"""천창·측창 개폐 제어 시험."""
import copy

import yaml

from app import psychro
from app.controller import ClimateController
from app.vents import Vent

with open("config/config.yaml", encoding="utf-8") as f:
    CFG = yaml.safe_load(f)


class Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


def run(c, clk, air, sec, weather=None, step=5):
    d = None
    for _ in range(int(sec / step)):
        clk.t += step
        d = c.step(air, weather=weather)
        assert not (d.outputs["roof_open"] and d.outputs["roof_close"])
        for s in ("side_a", "side_b"):
            assert not (d.outputs[f"{s}_open"] and d.outputs[f"{s}_close"])
    return d


def make():
    clk = Clock()
    return ClimateController(copy.deepcopy(CFG["climate"]), clk), clk


def test_vent_calibrates_closed_first_then_opens():
    v = Vent("roof", travel_sec=100, overrun_sec=10)
    o, c = v.update(100, 0)
    assert c and not o                    # 위치 모름 → 먼저 닫기
    t = 0
    while not v.calibrated:
        t += 5
        v.update(100, t)
    assert 105 <= t <= 120 and v.pos == 0  # 전체 이동 + 추가 회전
    t += 5
    assert v.update(100, t) == (False, False)   # 멈춘 직후 대기 (hold_sec)
    t += 60
    o, c = v.update(100, t)               # 대기 후 열기
    assert o and not c


def test_vent_partial_position_and_deadband():
    v = Vent("roof", travel_sec=100, reverse_delay_sec=0)
    v.calibrated, v.pos = True, 0.0
    t = 0
    v.update(50, t)
    while v.direction:
        t += 5
        v.update(50, t)
    assert 50 <= v.pos <= 55
    assert v.update(52, t + 5) == (False, False)  # 차이 5 % 미만 → 그대로


def test_temperature_opens_roof_before_side():
    c, clk = make()
    d = run(c, clk, psychro.compute(22, 60), 600)   # vent_on 20 + 2℃ → 천창 50 %, 측창 0 %
    assert 45 <= d.positions["roof"] <= 60
    assert d.positions["side_a"] == d.positions["side_b"] == 0
    d = run(c, clk, psychro.compute(25, 60), 1500)  # 더 더우면 둘 다 크게 (5분 평균 온도 반영)
    assert d.positions["roof"] == 100 and min(d.positions["side_a"], d.positions["side_b"]) >= 70
    assert not d.outputs["cooler"]                  # 창 열고 냉방 안 함


def test_rain_closes_roof_and_allows_cooling():
    c, clk = make()
    run(c, clk, psychro.compute(26, 60), 900)
    d = run(c, clk, psychro.compute(26, 60), 600, weather={"rain": True, "wind": 2})
    assert d.positions["roof"] == 0
    assert max(d.positions["side_a"], d.positions["side_b"]) <= CFG["climate"]["vents"]["rain_side_max"] + 5
    assert d.outputs["cooler"] and d.outputs["fan"]


def test_strong_wind_closes_all_and_alarms():
    c, clk = make()
    run(c, clk, psychro.compute(26, 60), 900)
    d = run(c, clk, psychro.compute(26, 60), 600, weather={"wind": 12})
    assert all(d.positions[k] == 0 for k in ("roof", "side_a", "side_b"))
    assert any("강풍" in a for a in d.alarms)


def test_heating_keeps_vents_closed_and_humid_opens_roof_a_little():
    c, clk = make()
    d = run(c, clk, psychro.compute(10, 60), 600)
    assert d.outputs["heater"] and all(d.positions[k] == 0 for k in ("roof", "side_a", "side_b"))
    c, clk = make()
    d = run(c, clk, psychro.compute(18, 88), 900)   # 따뜻하지만 과습 (결로 위험은 아님)
    assert 5 <= d.positions["roof"] <= 20
    assert not d.outputs["fan"]                     # 팬 대신 천창으로 제습


def test_sensor_failure_stops_vent_motors():
    c, clk = make()
    run(c, clk, psychro.compute(25, 60), 300)
    clk.t += 5
    d = c.step(None)
    assert not any(d.outputs[k] for k in ("roof_open", "roof_close", "side_a_open", "side_a_close", "side_b_open", "side_b_close"))
