"""수집 → 습공기 계산 → 제어 → 저장 주기 실행."""
from __future__ import annotations

import argparse
import logging
import os
import time
from datetime import datetime, timedelta

import yaml

from . import psychro
from .controller import ClimateController
from .drivers import ModbusDriver, SimDriver
from .journal import KST, JournalStore
from .nutrient import NutrientController
from .presence import PresenceMonitor, sprays_from_journal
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


ALARM_PREFIXES = ("고온", "저온", "센서", "강풍", "적설", "천창 리밋", "야간 침입", "농약 재출입")   # 경보등을 켜는 환경 경보
CRITICAL_CLIMATE = ("고온", "저온", "강풍", "적설")          # 시뮬레이션 알람 등급 (센서는 실제 장비만)


def weather_fields(wx: dict) -> dict:
    """처리된 기상 값 → InfluxDB 숫자 필드 (faults 목록은 개수로)."""
    out = {k: float(v) for k, v in wx.items() if isinstance(v, (int, float, bool))}
    out["faults"] = float(len(wx.get("faults", [])))
    return out


def alarm_lamp_state(nutrient_critical: bool, climate_alarm: bool) -> bool:
    """제어반 경보등 ON 조건."""
    return bool(nutrient_critical or climate_alarm)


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
    clock = getattr(driver, "clock", time.monotonic)
    # 기상 일 누적(우량·광량)은 실제 시각 기준. 시뮬 드라이버는 가상 시각
    climate = ClimateController(cfg["climate"], clock, getattr(driver, "clock", time.time))
    nutrient = NutrientController(cfg["nutrient"], clock)
    store = Storage()
    interval = cfg["interval_sec"]
    nutrient_every = max(1, int(cfg["nutrient"]["interval_sec"] / interval))
    stale_limit = cfg["climate"]["sensor_stale_cycles"]

    pcfg = cfg.get("presence") or {}
    presence = PresenceMonitor(pcfg) if pcfg.get("enabled") else None
    journal = JournalStore(db_path) if (presence and db_path) else None
    sprays, sprays_at = [], -1e9

    fails, cycle = 0, 0
    climate_alarm = nutrient_critical = False
    last_solar = None                 # NFT 일사 연동 순환용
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
            weather = limits = None
            try:
                weather = driver.read_weather()
            except Exception as e:
                log.error("기상 센서 읽기 오류: %s", e)
            try:
                limits = driver.read_limits()
            except Exception as e:             # 리밋 입력 실패 → 시간으로만 위치 추정
                log.error("창 리밋 입력 읽기 오류: %s", e)
            pstate = None
            if presence:
                try:
                    wall = time.time()
                    if journal and wall - sprays_at > 60:         # 농약 살포 기록은 1분마다 다시 읽음
                        since = (datetime.fromtimestamp(wall, KST).date() - timedelta(days=31)).isoformat()
                        sprays = sprays_from_journal(journal.list(zone, start=since, kind="pesticide"),
                                                     float(pcfg.get("reentry_hours", 24)))
                        sprays_at = wall
                    readings = driver.read_presence()
                    if readings is not None:           # None = 노드 없는 드라이버(시뮬레이션)
                        pstate = presence.update(readings, wall, sprays)
                except Exception as e:             # 사람 감지 문제로 환경 제어가 멈추면 안 됨
                    log.error("사람 감지 처리 오류: %s", e)
            decision = climate.step(air, sensor_ok=air is not None, weather=weather, limits=limits,
                                    paused=pstate.paused if pstate else None,
                                    urgent_max_pause=float(pcfg.get("urgent_max_pause_sec", 120)))
            if pstate:
                decision.alarms += pstate.alarms
                store.write("presence", pstate.fields, {"zone": zone})
            climate_alarm = any(a.startswith(ALARM_PREFIXES) for a in decision.alarms)
            last_solar = (decision.weather or {}).get("solar")
            try:
                driver.write_outputs(decision.outputs)
            except Exception as e:
                log.error("구동기 출력 오류: %s", e)

            if air:
                store.write("climate", air.as_dict(), {"zone": zone})
            store.write("actuator", {k: int(v) for k, v in decision.outputs.items()}, {"zone": zone})
            if decision.positions:
                store.write("vent", decision.positions, {"zone": zone})
            if decision.weather:
                store.write("weather", weather_fields(decision.weather), {"zone": zone})
            for a in decision.alarms:
                store.write("alarm", {"message": a}, {"zone": zone, "kind": "climate",
                                                      "level": "critical" if a.startswith(ALARM_PREFIXES)
                                                      else "warning"})
            log.info("%s | %s | %s", air.as_dict() if air else "센서없음",
                     decision.outputs, "; ".join(decision.reasons + decision.alarms))

        if cycle % nutrient_every == 0:
            try:
                try:
                    r = driver.read_nutrient()
                except Exception as e:
                    log.error("양액 센서 읽기 오류: %s", e)
                    r = None
                cmd = nutrient.step(r, solar=last_solar)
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
                                 "level": "critical" if a in cmd.critical_alarms else "warning"})
                log.info("양액 | %s | %s", cmd.states, "; ".join(cmd.reasons + cmd.alarms))
                nutrient_critical = cmd.critical
            except Exception as e:
                log.error("양액 처리 오류: %s", e)

        # 제어반 문짝 표시등: 경보등(양액 중대 경보·고온·저온·센서 이상)과 자동운전등.
        # 10초마다 다시 써서, 릴레이 모듈 통신 감시(watchdog)가 PC 정지를 알아채면
        # 자동운전등이 꺼지도록 한다.
        if cycle % nutrient_every == 0:
            try:
                driver.write_outputs({"alarm_lamp": alarm_lamp_state(nutrient_critical, climate_alarm),
                                      "run_lamp": True})
            except Exception as e:
                log.error("표시등 출력 오류: %s", e)

        # 통신 감시 유지: 모든 릴레이 모듈에 마지막 출력을 다시 쓰고(모듈 watchdog),
        # 하트비트 코일을 뒤집는다(외부 통신 감시 릴레이). 센서 일시 실패로 출력을 건너뛴 주기에도 실행.
        try:
            driver.keepalive()
        except Exception as e:
            log.error("통신 감시 신호 오류: %s", e)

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
