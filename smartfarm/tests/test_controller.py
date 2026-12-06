import copy

import pytest
import yaml

from app import psychro
from app.controller import ClimateController, Hysteresis

with open("config/config.yaml", encoding="utf-8") as f:
    CFG = yaml.safe_load(f)


class Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


def make(clock=None, vents=False):
    """vents=False: 창이 없는 온실(배기팬·히트펌프만) 동작 시험용 (차광·관수도 끔)."""
    cfg = copy.deepcopy(CFG["climate"])
    cfg["vents"]["enabled"] = vents
    cfg["shade"]["enabled"] = vents
    cfg["irrigation"]["enabled"] = vents
    return ClimateController(cfg, clock or Clock())


def test_hysteresis_holds_between_thresholds():
    h = Hysteresis(on=30, off=27, mode="high")
    assert h.update(31) is True
    assert h.update(28) is True   # 사이 구간 → 유지
    assert h.update(27) is False


def test_cold_turns_heater_on_and_blocks_fog():
    c = make()
    d = c.step(psychro.compute(10, 30))  # 저온 + 건조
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
    c.step(psychro.compute(22, 50))     # 냉방 OFF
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




def test_cold_humid_air_heats_instead_of_venting():
    d = make().step(psychro.compute(10, 95))  # 저온 + 과습 (결로 위험)
    assert d.outputs["heater"] is True
    assert d.outputs["fan"] is False
    assert any("난방 제습" in r for r in d.reasons)
