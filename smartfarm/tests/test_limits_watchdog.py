"""천창 모터별 리밋 스위치 확인 · 통신 감시(watchdog) 유지 신호 시험."""
from pathlib import Path

import yaml

from app.drivers import ModbusDriver
from app.vents import Vent

CFG = yaml.safe_load(Path(__file__).resolve().parents[1].joinpath("config/config.yaml").read_text())
ALL4, NONE4 = [True] * 4, [False] * 4


def calibrated_roof(pos=50.0):
    v = Vent("roof", 100.0, overrun_sec=10, reverse_delay_sec=0, hold_sec=0, label="천창")
    v.calibrated, v.pos = True, pos
    return v


def test_stops_as_soon_as_all_closed_limits_hit():
    v = calibrated_roof(50.0)
    v.update(0.0, 0.0, limits=(NONE4, NONE4))
    assert v.direction < 0
    # 추정은 아직 30 % 인데 리밋이 모두 눌림 → 즉시 정지, 위치 0 으로 맞춤
    out = v.update(0.0, 20.0, limits=(NONE4, ALL4))
    assert out == (False, False) and v.pos == 0.0 and not v.limit_alarms


def test_missing_limit_after_overrun_raises_alarm():
    v = calibrated_roof(20.0)
    v.update(0.0, 0.0, limits=(NONE4, NONE4))
    v.update(0.0, 20.0, limits=(NONE4, [True, True, False, True]))   # 0 % 도달, overrun 진행 중
    assert v.direction < 0
    v.update(0.0, 31.0, limits=(NONE4, [True, True, False, True]))   # overrun 10 초 지남
    assert v.direction == 0
    assert v.limit_alarms == ["천창 리밋 미도달: 3번 닫힘 — 모터·리밋 점검"]
    # 다음에 정상으로 모두 닿으면 경보 해제
    v.update(100.0, 40.0, limits=(NONE4, ALL4))
    v.update(100.0, 140.0, limits=(ALL4, NONE4))
    assert v.pos == 100.0 and v.direction == 0 and not v.limit_alarms


def test_open_and_closed_both_pressed_is_wiring_fault():
    v = calibrated_roof(50.0)
    v.update(50.0, 0.0, limits=([False, True, False, False], [False, True, False, False]))
    assert any("2번 열림·닫힘 동시" in a for a in v.limit_alarms)
    v.update(50.0, 1.0, limits=(NONE4, NONE4))
    assert not v.limit_alarms


def test_without_limits_time_based_as_before():
    v = calibrated_roof(5.0)
    v.update(0.0, 0.0)
    v.update(0.0, 5.0)
    assert v.direction < 0                     # 0 % 도달 후 overrun 동안 계속 닫음
    v.update(0.0, 16.0)
    assert v.direction == 0 and not v.limit_alarms


class FakeClient:
    def __init__(self, bits=None):
        self.writes, self.bits = [], bits or {}

    def write_coil(self, coil, value, device_id):
        self.writes.append((device_id, coil, value))

    def read_discrete_inputs(self, address, count, device_id):
        bit = self.bits.get((device_id, address))

        class R:
            bits = [bool(bit)]

            def isError(self):
                return bit is None
        return R()


def make_driver(bits=None):
    d = ModbusDriver.__new__(ModbusDriver)
    d.m = CFG["modbus"]
    d.client = FakeClient(bits)
    d._unmapped, d._coils, d._beat = set(), {}, False
    return d


def test_keepalive_toggles_heartbeat_and_rewrites_last_outputs():
    d = make_driver()
    d.write_outputs({"fan": True, "circulation": True, "roof_open": False})
    d.client.writes.clear()
    d.keepalive()
    w1 = list(d.client.writes)
    assert (13, 0, True) in w1                 # 하트비트 ON
    assert (10, 0, True) in w1 and (11, 0, False) in w1 and (11, 6, False) in w1
    d.client.writes.clear()
    d.keepalive()
    assert (13, 0, False) in d.client.writes   # 다음 주기 OFF → 펄스


def test_read_limits_from_input_module():
    bits = {(4, a): a in (4, 5, 6, 7) for a in range(8)}       # 모두 닫힘
    d = make_driver(bits)
    assert d.read_limits() == {"roof": (NONE4, ALL4)}


def test_read_limits_failure_falls_back_to_time():
    bits = {(4, a): False for a in range(7)}                     # 7번 주소 응답 없음
    d = make_driver(bits)
    assert d.read_limits() is None


def test_controller_reports_limit_alarm():
    from app.controller import ClimateController
    from app.psychro import compute

    t = [0.0]
    c = ClimateController(CFG["climate"], lambda: t[0])
    roof = c.vents["roof"]
    roof.calibrated, roof.pos = True, 0.0
    roof.limit_alarms = ["천창 리밋 미도달: 1번 닫힘 — 모터·리밋 점검"]
    d = c.step(compute(20.0, 70.0), limits={"roof": (NONE4, [False, True, True, True])})
    assert any(a.startswith("천창 리밋") for a in d.alarms)
