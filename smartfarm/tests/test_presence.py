"""사람 감지(RD-03D 노드) 연동 시험: 일시정지 · 재출입 경고 · 야간 침입 · 센서 이상 · 펌웨어 로직."""
import shutil
import subprocess
from datetime import datetime
from pathlib import Path

import pytest
import yaml

from app.controller import ClimateController
from app.drivers import ModbusDriver
from app.journal import Entry
from app.presence import KST, PresenceMonitor, in_night, sprays_from_journal
from app.psychro import compute

ROOT = Path(__file__).resolve().parents[1]
CFG = yaml.safe_load((ROOT / "config/config.yaml").read_text())
P = CFG["presence"]


def ts(s: str) -> float:
    return datetime.fromisoformat(s).replace(tzinfo=KST).timestamp()


def ok(present, count=1):
    return {"ok": True, "present": present, "count": count if present else 0, "nearest_cm": 200}


def test_guard_pauses_vents_and_alarms_after_long_pause():
    m = PresenceMonitor(P)
    t0 = ts("2026-12-08T10:00:00")
    st = m.update({"p1": ok(False), "p2": ok(True), "p3": ok(False)}, t0)
    assert st.paused == {"side_a": 0.0, "side_b": 0.0} and not st.alarms
    st = m.update({"p1": ok(False), "p2": ok(True), "p3": ok(False)}, t0 + 660)
    assert st.paused["side_a"] == 660
    assert any("정지 11분째" in a for a in st.alarms)
    st = m.update({"p1": ok(False), "p2": ok(False), "p3": ok(False)}, t0 + 700)
    assert st.paused == {}
    st = m.update({"p1": ok(False), "p2": ok(True), "p3": ok(False)}, t0 + 800)
    assert st.paused["side_a"] == 0.0                 # 새로 감지되면 시간 다시 셈


def test_sensor_fault_warns_but_does_not_pause():
    m = PresenceMonitor(P)
    st = m.update({"p1": ok(False), "p2": {"ok": False}, "p3": ok(False)}, ts("2026-12-08T10:00:00"))
    assert st.paused == {}
    assert st.alarms == ["사람 감지 센서 이상: 측창 통로 — 통신·레이더 점검"]
    st = m.update(None, ts("2026-12-08T10:00:10"))    # 드라이버가 못 읽음 → 모두 이상
    assert len(st.alarms) == 3


def test_reentry_warning_from_journal_spray():
    entries = [{"kind": "pesticide", "date": "2026-12-08", "spray_time": "09:30", "product": "A수화제",
                "reentry_hours": 12},
               {"kind": "pesticide", "date": "2026-12-01", "product": "오래된약"}]
    sprays = sprays_from_journal(entries, 24)
    m = PresenceMonitor(P)
    st = m.update({"p1": ok(True), "p2": ok(False), "p3": ok(False)}, ts("2026-12-08T15:00:00"), sprays)
    assert st.alarms == ["농약 재출입 경고: 출입구 — A수화제 살포 후 제한 시간 (12-08 21:30 까지). 보호구 착용 확인"]
    st = m.update({"p1": ok(True), "p2": ok(False), "p3": ok(False)}, ts("2026-12-08T21:31:00"), sprays)
    assert not st.alarms                              # 제한 시간 지남 (야간 전)
    st = m.update({"p1": ok(True), "p2": ok(False), "p3": ok(False)}, ts("2026-12-08T09:00:00"), sprays)
    assert not st.alarms                              # 살포 전


def test_spray_without_time_is_conservative():
    s = sprays_from_journal([{"kind": "pesticide", "date": "2026-12-08", "product": "B"}], 24)[0]
    assert s.start == ts("2026-12-08T00:00:00")       # 그날 처음부터
    assert s.until == ts("2026-12-09T23:59:00")       # 그날 23:59 + 24시간
    assert sprays_from_journal([{"kind": "pesticide", "date": "2026-12-08", "reentry_hours": 0}], 24) == []


def test_night_intrusion():
    assert in_night(ts("2026-12-08T23:10:00"), "22:00", "05:00")
    assert in_night(ts("2026-12-08T04:59:00"), "22:00", "05:00")
    assert not in_night(ts("2026-12-08T05:00:00"), "22:00", "05:00")
    m = PresenceMonitor(P)
    st = m.update({"p1": ok(False), "p2": ok(True), "p3": ok(True)}, ts("2026-12-08T23:30:00"))
    assert st.alarms == ["야간 침입 감지: 약제창고·육묘장"]   # p2 는 night 역할 아님
    m = PresenceMonitor({**P, "night_armed": False})
    assert not m.update({"p1": ok(True), "p2": ok(False), "p3": ok(False)}, ts("2026-12-08T23:30:00")).alarms


def test_unknown_role_rejected():
    with pytest.raises(ValueError):
        PresenceMonitor({"nodes": [{"name": "x", "unit": 7, "roles": ["door"]}]})


def _controller():
    t = [0.0]
    c = ClimateController(CFG["climate"], lambda: t[0])
    for v in c.vents.values():
        v.calibrated, v.pos = True, 0.0
    return c, t


def test_controller_holds_paused_vent():
    c, t = _controller()
    hot = compute(30.0, 60.0)                          # 더워서 창을 열어야 하는 상황
    for i in range(40):
        t[0] = i * 30.0
        d = c.step(hot, paused={"side_a": t[0]})
    assert not d.outputs["side_a_open"] and c.vents["side_a"].pos == 0.0
    assert c.vents["roof"].pos > 0                     # 사람 없는 천창은 정상 동작
    assert any("북측창 일시정지" in r for r in d.reasons)


def test_urgent_close_waits_only_limited_time():
    c, t = _controller()
    side = c.vents["side_a"]
    side.pos = 80.0
    rain = {"wind": 1.0, "wind_dir": 0, "rain": 1, "solar": 100, "t_out": 10, "rh_out": 90}
    d = c.step(compute(22.0, 80.0), weather=rain, paused={"side_a": 30.0})
    assert not d.outputs["side_a_close"]               # 30초째 → 아직 기다림
    t[0] = 200.0
    d = c.step(compute(22.0, 80.0), weather=rain, paused={"side_a": 130.0})
    assert d.outputs["side_a_close"]                   # 120초 넘음 → 비 때문에 닫음
    assert any("비·강풍으로 북측창 닫음" in a for a in d.alarms)


class FakeClient:
    def __init__(self, regs):
        self.regs = regs

    def read_holding_registers(self, address, count, device_id):
        r = self.regs.get(device_id)

        class R:
            registers = r or []

            def isError(self):
                return r is None
        return R()


def test_driver_reads_presence_nodes():
    d = ModbusDriver.__new__(ModbusDriver)
    d.presence = P
    d.client = FakeClient({7: [3, 1, 250, 12], 8: [2, 0, 0, 0]})     # 9번 응답 없음
    out = d.read_presence()
    assert out["p1"] == {"ok": True, "present": True, "count": 1, "nearest_cm": 250}
    assert out["p2"]["ok"] and not out["p2"]["present"]
    assert out["p3"] == {"ok": False}


def test_journal_spray_time_validation():
    base = {"date": "2026-12-08", "kind": "pesticide", "product": "A", "target": "진딧물", "dilution": 1000,
            "water_l": 100, "phi_days": 7, "worker": "홍길동"}
    assert Entry(**base, spray_time="09:30", reentry_hours=12).spray_time == "09:30"
    assert Entry(**base).spray_time == ""
    with pytest.raises(ValueError):
        Entry(**base, spray_time="25:00")


@pytest.mark.skipif(shutil.which("g++") is None, reason="g++ 없음")
def test_firmware_logic_on_host(tmp_path):
    fw = ROOT / "firmware"
    exe = tmp_path / "t"
    subprocess.run(["g++", "-std=c++11", "-Wall", "-Werror", f"-I{fw / 'rd03d_node'}",
                    str(fw / "test/test_node.cpp"), "-o", str(exe)], check=True)
    r = subprocess.run([str(exe)], capture_output=True, text=True)
    assert r.returncode == 0 and "7 passed" in r.stdout, r.stdout
