import copy

import pytest
import yaml

from app import psychro
from app.controller import ClimateController, Hysteresis
from app.nutrient import NutrientController, NutrientReading

with open("config/config.yaml", encoding="utf-8") as f:
    CFG = yaml.safe_load(f)


class Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


def make(clock=None):
    return ClimateController(copy.deepcopy(CFG["climate"]), clock or Clock())


def test_hysteresis_holds_between_thresholds():
    h = Hysteresis(on=30, off=27, mode="high")
    assert h.update(31) is True
    assert h.update(28) is True   # 사이 구간 → 유지
    assert h.update(27) is False


def test_cold_turns_heater_on_and_blocks_fog():
    c = make()
    d = c.step(psychro.compute(13, 30))  # 저온 + 건조
    assert d.outputs["heater"] is True
    assert d.outputs["fog"] is False
    assert d.outputs["cooler"] is False


def test_hot_turns_fan_and_cooler_on():
    d = make().step(psychro.compute(32, 60))
    assert d.outputs["fan"] and d.outputs["cooler"]
    assert not d.outputs["heater"]


def test_dry_air_triggers_fog_pulse():
    clk = Clock()
    c = make(clk)
    air = psychro.compute(24, 40)  # HD 약 13 g/m³
    assert c.step(air).outputs["fog"] is True
    clk.t = 15  # on 10초 지난 뒤 → off 구간
    assert c.step(air).outputs["fog"] is False
    clk.t = 61  # 다음 주기
    assert c.step(air).outputs["fog"] is True


def test_humid_air_turns_fan_on_and_alarms_dew_risk():
    d = make().step(psychro.compute(20, 95))
    assert d.outputs["fan"] is True
    assert d.outputs["fog"] is False
    assert "결로 위험" in d.alarms


def test_min_off_time_protects_compressor():
    clk = Clock()
    c = make(clk)
    c.step(psychro.compute(32, 50))
    assert c.act["cooler"].state
    clk.t = 400
    c.step(psychro.compute(26, 50))     # 냉방 OFF
    assert not c.act["cooler"].state
    clk.t = 450
    c.step(psychro.compute(32, 50))     # 50초 뒤 재요청 → 최소 정지 시간으로 대기
    assert not c.act["cooler"].state
    clk.t = 701
    c.step(psychro.compute(32, 50))
    assert c.act["cooler"].state


def test_sensor_failure_goes_to_safe_state():
    d = make().step(None)
    assert d.outputs == {"fan": True, "cooler": False, "heater": False, "fog": False}


def test_invalid_setpoints_rejected():
    cfg = copy.deepcopy(CFG["climate"])
    cfg["setpoints"]["cool_off"] = 10
    with pytest.raises(ValueError):
        ClimateController(cfg)


# ---------------- 양액 ----------------
def test_low_ec_doses_ab_then_waits():
    clk = Clock()
    n = NutrientController(CFG["nutrient"], clk)
    cmd = n.step(NutrientReading(2.0, 5.8, 20, True))
    assert cmd.pump_a > 0 and cmd.pump_b > 0
    clk.t = 60
    assert n.step(NutrientReading(2.0, 5.8, 20, True)).pump_a == 0  # 교반 대기


def test_high_ph_doses_acid():
    cmd = NutrientController(CFG["nutrient"], Clock()).step(NutrientReading(2.5, 6.5, 20, True))
    assert cmd.pump_acid > 0 and cmd.pump_a == 0


def test_low_level_stops_dosing():
    cmd = NutrientController(CFG["nutrient"], Clock()).step(NutrientReading(1.0, 7.0, 20, False))
    assert (cmd.pump_a, cmd.pump_acid) == (0, 0)
    assert cmd.alarms


def test_dose_limit_per_hour():
    clk = Clock()
    n = NutrientController(CFG["nutrient"], clk)
    for i in range(CFG["nutrient"]["max_doses_per_hour"]):
        clk.t = i * 301
        assert n.step(NutrientReading(1.5, 5.8, 20, True)).pump_a > 0
    clk.t += 301
    cmd = n.step(NutrientReading(1.5, 5.8, 20, True))
    assert cmd.pump_a == 0 and any("최대" in a for a in cmd.alarms)
