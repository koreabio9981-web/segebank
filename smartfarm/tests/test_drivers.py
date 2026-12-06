"""제어반 배선에 맞춘 릴레이 출력(신호 반전·미등록 출력·경보등) 시험."""
from pathlib import Path

import yaml

from app.drivers import ModbusDriver
from app.main import alarm_lamp_state

CFG = yaml.safe_load(Path(__file__).resolve().parents[1].joinpath("config/config.yaml").read_text())


class FakeClient:
    def __init__(self):
        self.writes = []

    def write_coil(self, coil, value, device_id):
        self.writes.append((device_id, coil, value))


def make_driver(relays=None):
    d = ModbusDriver.__new__(ModbusDriver)        # 실제 통신 연결 없이 생성
    d.m = {"relays": relays or CFG["modbus"]["relays"]}
    d.client = FakeClient()
    d._unmapped, d._coils, d._beat = set(), {}, False
    return d


def test_circulation_is_inverted_for_nc_contact():
    d = make_driver()
    d.write_outputs({"circulation": True, "chiller": True})
    assert (11, 0, False) in d.client.writes      # 펌프 운전 = 코일 OFF (NC 접점 닫힘)
    assert (11, 2, True) in d.client.writes
    d.client.writes.clear()
    d.write_outputs({"circulation": False})
    assert d.client.writes == [(11, 0, True)]     # 펌프 정지 = 코일 ON


def test_unmapped_output_is_skipped():
    d = make_driver({"fan": {"unit": 10, "coil": 0}})
    d.write_outputs({"fan": True, "alarm_lamp": True})
    d.write_outputs({"alarm_lamp": False})
    assert d.client.writes == [(10, 0, True)]
    assert d._unmapped == {"alarm_lamp"}


def test_alarm_lamp_mapped():
    d = make_driver()
    d.write_outputs({"alarm_lamp": True})
    assert d.client.writes == [(11, 4, True)]


def test_alarm_lamp_state():
    assert alarm_lamp_state(True, False)
    assert alarm_lamp_state(False, True)
    assert not alarm_lamp_state(False, False)
