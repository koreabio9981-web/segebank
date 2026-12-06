"""장비 제어 시뮬레이션.

온실 모델(greenhouse_sim)과 실제 제어 로직(controller·nutrient)을 연결해
지난 N시간을 빠르게 계산하여 InfluxDB에 기록하고, --follow 를 주면 이어서 실시간으로 계속 돈다.
Grafana '장비 제어 시뮬레이션' 대시보드에서 결과를 본다.

    python -m app.simulate --hours 48            # 지난 48시간 고속 시뮬레이션
    python -m app.simulate --hours 48 --follow   # 이어서 실시간 계속
"""
from __future__ import annotations

import argparse
import logging
import os
import time

from . import psychro
from .controller import ClimateController
from .greenhouse_sim import GreenhouseModel
from .main import CRITICAL_CLIMATE, load_config, load_profile, weather_fields
from .nutrient import NutrientController
from .settings_store import SettingsStore
from .storage import Storage

log = logging.getLogger("simulate")


class Simulation:
    def __init__(self, cfg: dict, hours: float, step: float, store: Storage,
                 fault_at_h: float | None = None, rain_hour: float | None = 13.0,
                 gust_hour: float | None = 16.0, snow_hour: float | None = None):
        self.zone = cfg.get("zone", "zone1")
        db_path = os.getenv("SETTINGS_DB") or cfg.get("settings_db")
        settings = SettingsStore(db_path) if db_path else None
        cfg, self.profile = load_profile(settings, cfg, self.zone)
        self.cfg = cfg
        self.step = step
        self.store = store
        self.vt = time.time() - hours * 3600          # 가상 시각
        faults = [(fault_at_h, fault_at_h + 0.25)] if fault_at_h is not None else []
        gh = (self.profile or {}).get("greenhouse") or {}
        summ = (self.profile or {}).get("summary") or {}
        v = cfg["climate"].get("vents") or {}
        # 날씨 이벤트는 둘째 날 현지 시각 기준 (창이 열려 있는 낮에 보이도록)
        rain = [(h, h + 1.0)] if (h := self._day2_hour(rain_hour)) is not None else []
        gust = [(h, h + 0.5)] if (h := self._day2_hour(gust_hour)) is not None else []
        snow = [(h, h + 3.0)] if (h := self._day2_hour(snow_hour)) is not None else []
        self.model = GreenhouseModel(
            start_ts=self.vt, tank_l=gh.get("tank_volume_l", 3000), fault_windows=faults,
            rain_windows=rain, gust_windows=gust, snow_windows=snow,
            area_m2=summ.get("area_m2", 1664), flow_lpm=summ.get("total_flow_lpm", 180),
            roof_travel_sec=v.get("roof_travel_sec", 180), side_travel_sec=v.get("side_travel_sec", 240),
            shade_travel_sec=(cfg["climate"].get("shade") or {}).get("travel_sec", 240))
        clock = lambda: self.vt  # noqa: E731  제어 타이머도 가상 시각 사용
        self.climate = ClimateController(cfg["climate"], clock, clock)
        self.nutrient = NutrientController(cfg["nutrient"], clock)
        self.nutrient_every = max(1, round(cfg["nutrient"]["interval_sec"] / step))
        self.n = 0
        self.counts = {k: 0 for k in ("heater", "fan", "cooler", "fog", "refill_valve", "chiller",
                                      "water_heater", "roof_open", "roof_close", "side_a_open",
                                      "side_a_close", "side_b_open", "side_b_close", "shade_deploy",
                                      "shade_retract", "irr_zone1", "irr_zone2", "dose", "alarm")}
        self._prev: dict[str, bool] = {}

    def _day2_hour(self, hour: float | None) -> float | None:
        """시작 후 24시간이 지난 뒤 처음 오는 현지 시각 hour 의 경과 시간(h)."""
        if hour is None or hour < 0:
            return None
        start_local = (self.vt / 3600 + 9) % 24
        return 24 + (hour - start_local) % 24

    def tick(self) -> None:
        self.vt += self.step
        self.n += 1
        m, z, ts, w = self.model, {"zone": self.zone}, self.vt, self.store.write
        m.advance(self.vt)

        air = psychro.compute(*m.climate())
        d = self.climate.step(air, weather=m.station(ts))
        m.set_outputs(d.outputs)
        w("climate", air.as_dict(), z, ts)
        w("actuator", {k: int(v) for k, v in d.outputs.items()}, z, ts)
        if d.positions:
            w("vent", {**d.positions, "roof_real": round(m.roof, 1), "side_a_real": round(m.side_a, 1),
                       "side_b_real": round(m.side_b, 1), "shade_real": round(m.shade, 1)}, z, ts)
        for a in d.alarms:
            lvl = "critical" if a.startswith(CRITICAL_CLIMATE) else "warning"
            w("alarm", {"message": a}, {**z, "kind": "climate", "level": lvl}, ts)
            self.counts["alarm"] += 1

        if self.n % self.nutrient_every == 0:
            r = m.nutrient()
            cmd = self.nutrient.step(r, solar=(d.weather or {}).get("solar"))
            m.set_outputs(cmd.states)
            if any((cmd.pump_a, cmd.pump_acid, cmd.pump_base, cmd.dilute)):
                m.dose(cmd.pump_a, cmd.pump_b, cmd.pump_acid, cmd.pump_base, cmd.dilute)
                self.counts["dose"] += 1
            w("nutrient", {"ec": r.ec, "ph": r.ph, "water_temp": r.water_temp,
                           "flow_lpm": r.flow_lpm or 0.0, "level_pct": m.level_pct(),
                           "level_ok": int(r.level_ok), "refill_needed": int(r.refill_needed)}, z, ts)
            w("actuator", {k: int(v) for k, v in cmd.states.items()}, z, ts)
            w("dosing", {"a": cmd.pump_a, "b": cmd.pump_b, "acid": cmd.pump_acid,
                         "base": cmd.pump_base, "dilute": cmd.dilute}, z, ts)
            for a in cmd.alarms:
                w("alarm", {"message": a},
                  {**z, "kind": "nutrient", "level": "critical" if a in cmd.critical_alarms else "warning"}, ts)
                self.counts["alarm"] += 1
            for k, v in cmd.states.items():
                self._count(k, v)
        for k, v in d.outputs.items():
            self._count(k, v)

        if self.n % max(1, round(60 / self.step)) == 0:  # 1분마다 외기·설정값
            if d.weather:
                w("weather", weather_fields(d.weather), z, ts)
            sp, nu = self.cfg["climate"]["setpoints"], self.cfg["nutrient"]
            w("setpoint", {"heat_on": sp["heat_on"], "fan_on": sp["fan_on"], "cool_on": sp["cool_on"],
                           "vent_on": sp.get("vent_on", sp["fan_on"]),
                           "hd_fog_on": sp["hd_fog_on"], "hd_humid_on": sp["hd_humid_on"],
                           "ec_target": nu["ec_target"], "ph_target": nu["ph_target"],
                           "flow_min": nu["nft"]["flow_min_lpm"]}, z, ts)

    def _count(self, k: str, v: bool) -> None:
        if k in self.counts and v and not self._prev.get(k):
            self.counts[k] += 1  # 켜진 횟수
        self._prev[k] = v


def main() -> None:
    ap = argparse.ArgumentParser(description="장비 제어 시뮬레이션")
    ap.add_argument("--config", default=os.getenv("SMARTFARM_CONFIG", "config/config.yaml"))
    ap.add_argument("--hours", type=float, default=48, help="고속으로 계산할 지난 시간")
    ap.add_argument("--step", type=float, default=10, help="계산 간격(초)")
    ap.add_argument("--fault-at", type=float, default=30.0,
                    help="시뮬 시작 후 몇 시간째 순환 유량 저하 고장을 넣을지 (음수면 없음)")
    ap.add_argument("--rain-hour", type=float, default=13.0, help="둘째 날 몇 시에 비(1시간)를 넣을지 (음수면 없음)")
    ap.add_argument("--gust-hour", type=float, default=16.0, help="둘째 날 몇 시에 강풍(30분)을 넣을지 (음수면 없음)")
    ap.add_argument("--snow-hour", type=float, default=-1,
                    help="둘째 날 몇 시에 눈(3시간, 시간당 3 cm)을 넣을지 (기본: 없음)")
    ap.add_argument("--follow", action="store_true", help="고속 계산 후 실시간으로 계속")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

    store = Storage(batch_size=5000)
    sim = Simulation(load_config(args.config), args.hours, args.step, store,
                     args.fault_at if args.fault_at >= 0 else None, args.rain_hour, args.gust_hour, args.snow_hour)
    crop = ((sim.profile or {}).get("crop") or {}).get("name", "config.yaml 기본값")
    log.info("시뮬레이션 시작: 지난 %.0f시간, %.0f초 간격, 작물 설정 '%s'", args.hours, args.step, crop)
    t0 = time.time()
    while sim.vt + args.step <= time.time():
        sim.tick()
    store.flush()
    log.info("고속 계산 완료 (%.1f초, %d단계). 장비 켜짐 횟수: %s",
             time.time() - t0, sim.n, sim.counts)

    if args.follow:
        log.info("실시간 시뮬레이션 계속 (Ctrl+C 로 종료)")
        store.batch_size = 0
        while True:
            time.sleep(max(0.0, sim.vt + args.step - time.time()))
            sim.tick()


if __name__ == "__main__":
    main()
