"""수집 → 습공기 계산 → 제어 → 저장 주기 실행."""
from __future__ import annotations

import argparse
import logging
import os
import time

import yaml

from . import psychro
from .controller import ClimateController
from .drivers import ModbusDriver, SimDriver
from .nutrient import NutrientController
from .settings_store import SettingsStore, apply_profile
from .storage import Storage

log = logging.getLogger("smartfarm")


def load_config(path: str) -> dict:
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f)


def load_profile(settings: SettingsStore | None, base: dict, zone: str):
    """설정 화면에서 등록한 작업장·작물 값을 기본 설정 위에 덮어쓴다."""
    if settings is None:
        return base, None
    try:
        profile = settings.active_profile(zone)
    except Exception as e:  # DB 문제로 제어가 멈추면 안 됨
        log.error("설정 DB 읽기 실패 → 기존 설정 유지: %s", e)
        return None, None
    return apply_profile(base, profile), profile


def run(cfg: dict, max_cycles: int | None = None) -> None:
    zone = cfg.get("zone", "zone1")
    db_path = os.getenv("SETTINGS_DB") or cfg.get("settings_db")
    settings = SettingsStore(db_path) if db_path else None
    base_cfg = cfg
    cfg, profile = load_profile(settings, base_cfg, zone)
    cfg = cfg or base_cfg
    if profile and profile.get("crop"):
        log.info("작업장 '%s' / 작물 '%s' 설정 적용", profile["greenhouse"]["name"], profile["crop"]["name"])
    reload_every = max(1, int(cfg.get("settings_reload_sec", 60) / cfg["interval_sec"]))
    driver = SimDriver(cfg) if cfg["driver"] == "sim" else ModbusDriver(cfg)
    climate = ClimateController(cfg["climate"])
    nutrient = NutrientController(cfg["nutrient"])
    store = Storage()
    interval = cfg["interval_sec"]
    nutrient_every = max(1, int(cfg["nutrient"]["interval_sec"] / interval))
    stale_limit = cfg["climate"]["sensor_stale_cycles"]

    fails, cycle = 0, 0
    while max_cycles is None or cycle < max_cycles:
        started = time.monotonic()
        cycle += 1
        if settings and cycle % reload_every == 0:
            new_cfg, profile = load_profile(settings, base_cfg, zone)
            if new_cfg and new_cfg != cfg:
                try:
                    climate.apply_setpoints(new_cfg["climate"]["setpoints"])
                    nutrient.apply_config(new_cfg["nutrient"])
                    cfg = new_cfg
                    crop = (profile or {}).get("crop") or {}
                    log.info("설정 변경 적용: 작물 '%s'", crop.get("name", "-"))
                except ValueError as e:
                    log.error("잘못된 설정 → 적용 안 함: %s", e)
        air = None
        try:
            reading = driver.read_climate()
            if reading:
                air = psychro.compute(*reading)
                fails = 0
            else:
                fails += 1
        except Exception as e:
            fails += 1
            log.error("센서 읽기 오류: %s", e)

        # 일시적 통신 실패는 직전 출력 유지, 연속 실패 시 안전 상태
        # (환경 센서가 실패해도 양액 순환 감시는 계속 돈다)
        if air is not None or fails >= stale_limit:
            decision = climate.step(air, sensor_ok=air is not None)
            try:
                driver.write_outputs(decision.outputs)
            except Exception as e:
                log.error("구동기 출력 오류: %s", e)

            if air:
                store.write("climate", air.as_dict(), {"zone": zone})
            store.write("actuator", {k: int(v) for k, v in decision.outputs.items()}, {"zone": zone})
            for a in decision.alarms:
                store.write("alarm", {"message": a}, {"zone": zone, "kind": "climate"})
            log.info("%s | %s | %s", air.as_dict() if air else "센서없음",
                     decision.outputs, "; ".join(decision.reasons + decision.alarms))

        if cycle % nutrient_every == 0:
            try:
                try:
                    r = driver.read_nutrient()
                except Exception as e:
                    log.error("양액 센서 읽기 오류: %s", e)
                    r = None
                cmd = nutrient.step(r)
                driver.write_outputs(cmd.states)   # 순환펌프·보충밸브·칠러·수온히터
                if any((cmd.pump_a, cmd.pump_b, cmd.pump_acid, cmd.pump_base, cmd.dilute)):
                    driver.dose(cmd.pump_a, cmd.pump_b, cmd.pump_acid, cmd.pump_base, cmd.dilute)
                if r:
                    fields = {"ec": r.ec, "ph": r.ph, "water_temp": r.water_temp,
                              "level_ok": int(r.level_ok), "refill_needed": int(r.refill_needed)}
                    if r.flow_lpm is not None:
                        fields["flow_lpm"] = r.flow_lpm
                    store.write("nutrient", fields, {"zone": zone})
                store.write("actuator", {k: int(v) for k, v in cmd.states.items()}, {"zone": zone})
                store.write("dosing", {"a": cmd.pump_a, "b": cmd.pump_b, "acid": cmd.pump_acid,
                                       "base": cmd.pump_base, "dilute": cmd.dilute}, {"zone": zone})
                for a in cmd.alarms:
                    store.write("alarm", {"message": a},
                                {"zone": zone, "kind": "nutrient",
                                 "level": "critical" if cmd.critical else "warning"})
                log.info("양액 | %s | %s", cmd.states, "; ".join(cmd.reasons + cmd.alarms))
            except Exception as e:
                log.error("양액 처리 오류: %s", e)

        time.sleep(max(0.0, interval - (time.monotonic() - started)))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=os.getenv("SMARTFARM_CONFIG", "config/config.yaml"))
    ap.add_argument("--cycles", type=int, default=None, help="지정 횟수만 실행(테스트용)")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    run(load_config(args.config), args.cycles)


if __name__ == "__main__":
    main()
