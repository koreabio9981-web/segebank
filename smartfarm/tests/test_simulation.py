"""48시간 시뮬레이션 회귀 시험: 장비가 상황에 맞게 동작하고 값이 안전 범위에 머무는지."""
import collections
import os
import time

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


@pytest.fixture(scope="module")
def sim(tmp_path_factory):
    os.environ["SETTINGS_DB"] = str(tmp_path_factory.mktemp("db") / "s.db")
    rec = Recorder()
    s = Simulation(load_config("config/config.yaml"), hours=48, step=10, store=rec, fault_at_h=30)
    end = time.time()
    while s.vt + 10 <= end:
        s.tick()
    os.environ.pop("SETTINGS_DB")
    return s, rec


def values(rec, meas, field):
    return [f[field] for _, f, _ in rec.rows[meas] if field in f]


def test_every_device_operates(sim):
    s, _ = sim
    for dev in ("heater", "fan", "cooler", "fog", "refill_valve", "chiller", "water_heater"):
        assert s.counts[dev] > 0, f"{dev} 가 한 번도 켜지지 않음"
    assert s.counts["dose"] > 0


def test_climate_held_near_setpoints(sim):
    s, rec = sim
    sp = s.cfg["climate"]["setpoints"]
    temps = values(rec, "climate", "temp")
    assert min(temps) > sp["heat_on"] - 2      # 밤에도 난방으로 유지
    assert max(temps) < sp["cool_on"] + 3      # 더운 날도 냉방으로 억제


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
    crit = [f["message"] for _, f, t in rec.rows["alarm"] if t.get("level") == "critical"]
    assert crit and all("유량" in m for m in crit)


def test_heater_and_cooler_never_on_together(sim):
    _, rec = sim
    for _, f, _ in rec.rows["actuator"]:
        if "heater" in f:
            assert not (f["heater"] and f["cooler"])
