"""48시간 시뮬레이션 회귀 시험: 장비가 상황에 맞게 동작하고 값이 안전 범위에 머무는지."""
import collections
import os
from unittest import mock

import pytest

from app.main import load_config
from app.simulate import Simulation


class Recorder:
    batch_size = 0

    def __init__(self):
        self.rows = collections.defaultdict(list)

    def write(self, measurement, fields, tags=None, ts=None):
        self.rows[measurement].append((ts, fields, tags or {}))

    def flush(self):
        pass


# 끝 시각 고정 (2026-12-04 09:00 KST): 시뮬레이션이 '지금'부터 거꾸로 48시간을 계산하므로
# 고정하지 않으면 시험을 돌리는 시각에 따라 날씨 위상이 달라져 결과가 흔들린다.
END = 1796335200 + 9 * 3600


@pytest.fixture(scope="module")
def sim(tmp_path_factory):
    os.environ["SETTINGS_DB"] = str(tmp_path_factory.mktemp("db") / "s.db")
    rec = Recorder()
    with mock.patch("time.time", return_value=END):
        s = Simulation(load_config("config/config.yaml"), hours=48, step=10, store=rec, fault_at_h=30)
    end = END
    while s.vt + 10 <= end:
        s.tick()
    os.environ.pop("SETTINGS_DB")
    return s, rec


def values(rec, meas, field):
    return [f[field] for _, f, _ in rec.rows[meas] if field in f]


def test_every_device_operates(sim):
    s, _ = sim
    for dev in ("heater", "fan", "cooler", "fog", "refill_valve", "chiller", "water_heater",
                "roof_open", "roof_close", "side_a_open", "side_a_close", "side_b_open", "side_b_close",
                "shade_deploy", "shade_retract", "irr_zone1", "irr_zone2"):
        assert s.counts[dev] > 0, f"{dev} 가 한 번도 켜지지 않음"
    assert s.counts["dose"] > 0


def test_climate_held_near_setpoints(sim):
    s, rec = sim
    sp = s.cfg["climate"]["setpoints"]
    temps = values(rec, "climate", "temp")
    assert min(temps) > sp["heat_on"] - 2      # 밤에도 난방으로 유지
    # 창이 열려 있을 때는 냉방(히트펌프)을 쓰지 않고 환기로만 식히므로(설계), 상한은 배기팬 기준
    assert max(temps) < sp["fan_on"] + 3       # 더운 날도 환기·냉방으로 억제
    acts = {ts: f for ts, f, _ in rec.rows["actuator"] if "fan" in f}
    hot = [ts for ts, f, _ in rec.rows["climate"] if f.get("temp", 0) > sp["fan_on"] + 1 and ts in acts]
    assert hot and all(acts[ts]["fan"] or acts[ts]["cooler"] for ts in hot)   # 더우면 팬 또는 냉방이 반드시 동작


def test_nutrient_held_in_range(sim):
    s, rec = sim
    n = s.cfg["nutrient"]
    ec = values(rec, "nutrient", "ec")
    assert abs(ec[-1] - n["ec_target"]) < 0.3
    wt = values(rec, "nutrient", "water_temp")
    assert n["nft"]["water_heater_on"] - 1 < min(wt) and max(wt) < n["nft"]["chiller_on"] + 1
    assert min(values(rec, "nutrient", "level_pct")) > 50


def test_flow_fault_raises_critical_alarm(sim):
    _, rec = sim
    crit = [f["message"] for _, f, t in rec.rows["alarm"]
            if t.get("level") == "critical" and t.get("kind") == "nutrient"]
    assert crit and all("유량" in m for m in crit)


def test_heater_and_cooler_never_on_together(sim):
    _, rec = sim
    for _, f, _ in rec.rows["actuator"]:
        if "heater" in f:
            assert not (f["heater"] and f["cooler"])


def test_vent_position_estimate_matches_real(sim):
    """시간 기반 개도 추정이 실제 창 위치와 맞는지 (처음 1시간 위치 맞춤 이후)."""
    _, rec = sim
    rows = [f for _, f, _ in rec.rows["vent"]][360:]
    assert max(abs(f["roof"] - f["roof_real"]) for f in rows) <= 10
    for s in ("side_a", "side_b", "shade"):
        assert max(abs(f[s] - f[f"{s}_real"]) for f in rows) <= 10
    assert max(f["roof"] for f in rows) == 100


def test_rain_and_gust_close_roof(sim):
    s, rec = sim
    weather = {ts: f for ts, f, _ in rec.rows["weather"]}
    vent = {ts: f for ts, f, _ in rec.rows["vent"]}
    rain_ts = sorted(ts for ts, f in weather.items() if f["rain"])
    gust_ts = sorted(ts for ts, f in weather.items() if f["wind"] >= 10)
    assert rain_ts and gust_ts
    # 이벤트 시작 5분 뒤부터는 천창이 닫혀 있어야 함
    for ts in rain_ts + gust_ts:
        if ts - 300 in weather and weather[ts - 300].get("rain", 0) == weather[ts].get("rain") \
                and (weather[ts - 300]["wind"] >= 10) == (weather[ts]["wind"] >= 10):
            assert vent[ts]["roof_real"] <= 5, ts
