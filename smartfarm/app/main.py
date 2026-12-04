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
from .storage import Storage

log = logging.getLogger("smartfarm")


def load_config(path: str) -> dict:
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f)


def run(cfg: dict, max_cycles: int | None = None) -> None:
    zone = cfg.get("zone", "zone1")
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
        if air is None and fails < stale_limit:
            time.sleep(interval)
            continue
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
                r = driver.read_nutrient()
                cmd = nutrient.step(r)
                if any((cmd.pump_a, cmd.pump_b, cmd.pump_acid, cmd.pump_base)):
                    driver.dose(cmd.pump_a, cmd.pump_b, cmd.pump_acid, cmd.pump_base)
                if r:
                    store.write("nutrient", {"ec": r.ec, "ph": r.ph, "water_temp": r.water_temp,
                                             "level_ok": int(r.level_ok)}, {"zone": zone})
                store.write("dosing", {"a": cmd.pump_a, "b": cmd.pump_b,
                                       "acid": cmd.pump_acid, "base": cmd.pump_base}, {"zone": zone})
                for a in cmd.alarms:
                    store.write("alarm", {"message": a}, {"zone": zone, "kind": "nutrient"})
                if cmd.reasons or cmd.alarms:
                    log.info("양액 | %s", "; ".join(cmd.reasons + cmd.alarms))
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
