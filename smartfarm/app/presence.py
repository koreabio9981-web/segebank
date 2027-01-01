"""사람 감지(RD-03D 노드) 활용: 창·커튼 일시정지 · 체류 기록 · 농약 재출입 경고 · 야간 침입 알림.

노드(ATmega2560 + RD-03D)는 Modbus RTU 슬레이브로 '사람 있음·표적 수·가장 가까운 거리'를 준다
(firmware/rd03d_node/README.md). 이 모듈은 그 값을 받아 판단만 한다 — 레이더는 안전 인증 장치가
아니므로 비상정지·리밋 스위치를 대신하지 않는다. 노드 고장 시 장비를 멈추지 않고 경고만 낸다.

설정 (config.yaml 의 presence):
  nodes: [{name, label, unit, vents: [side_a, ...], roles: [guard | reentry | night]}]
    guard   : 사람 있으면 vents 에 적은 창·커튼을 멈춤
    reentry : 농약 살포 후 재출입 제한 시간 안에 사람이 들어오면 경고
    night   : 야간(night.start~end) 에 사람이 감지되면 침입 알림
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date as Date
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))
ROLES = {"guard", "reentry", "night"}


@dataclass
class Spray:
    product: str
    start: float           # 살포 시각 (unix)
    until: float           # 재출입 가능 시각 (unix)


@dataclass
class PresenceState:
    paused: dict[str, float] = field(default_factory=dict)   # 창 이름 → 멈춘 지 몇 초
    alarms: list[str] = field(default_factory=list)
    reasons: list[str] = field(default_factory=list)
    fields: dict[str, int] = field(default_factory=dict)     # InfluxDB 'presence' 기록용
    present: dict[str, bool] = field(default_factory=dict)


def sprays_from_journal(entries: list[dict], default_hours: float) -> list[Spray]:
    """영농일지 농약 살포 기록 → 재출입 제한 구간.
    살포 시각(spray_time)이 없으면 그날 23:59 로 봄(안전 쪽 — 그날 하루와 제한 시간 동안 경고)."""
    out = []
    for e in entries:
        if e.get("kind") != "pesticide":
            continue
        hours = e.get("reentry_hours")
        hours = default_hours if hours is None else float(hours)
        if hours <= 0:
            continue
        d = Date.fromisoformat(str(e["date"]))
        day0 = datetime(d.year, d.month, d.day, tzinfo=KST)
        if e.get("spray_time"):
            hh, mm = (int(x) for x in str(e["spray_time"]).split(":")[:2])
            start = end = day0 + timedelta(hours=hh, minutes=mm)
        else:
            start, end = day0, day0 + timedelta(hours=23, minutes=59)
        out.append(Spray(e.get("product") or "농약", start.timestamp(), (end + timedelta(hours=hours)).timestamp()))
    return out


def _minutes(hhmm: str) -> int:
    h, m = (int(x) for x in hhmm.split(":"))
    return h * 60 + m


def in_night(now: float, start: str, end: str) -> bool:
    t = datetime.fromtimestamp(now, KST)
    m, s, e = t.hour * 60 + t.minute, _minutes(start), _minutes(end)
    return s <= m < e if s < e else (m >= s or m < e)


class PresenceMonitor:
    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.nodes = cfg.get("nodes") or []
        for n in self.nodes:
            bad = set(n.get("roles") or []) - ROLES
            if bad:
                raise ValueError(f"presence 노드 {n.get('name')}: 알 수 없는 역할 {bad}")
        self.pause_alarm = float(cfg.get("pause_alarm_sec", 600))
        self.night = cfg.get("night") or {"start": "22:00", "end": "05:00"}
        self.night_armed = bool(cfg.get("night_armed", True))
        self._pause_since: dict[str, float] = {}

    def label(self, n: dict) -> str:
        return n.get("label") or n["name"]

    def update(self, readings: dict | None, now: float, sprays: list[Spray] | None = None) -> PresenceState:
        st = PresenceState()
        readings = readings or {}
        guarded: set[str] = set()
        for n in self.nodes:
            name, roles = n["name"], set(n.get("roles") or [])
            r = readings.get(name)
            ok = bool(r and r.get("ok"))
            present = ok and bool(r.get("present"))
            st.present[name] = present
            st.fields[f"{name}_present"] = int(present)
            st.fields[f"{name}_ok"] = int(ok)
            if ok:
                st.fields[f"{name}_count"] = int(r.get("count") or 0)
            if not ok:
                st.alarms.append(f"사람 감지 센서 이상: {self.label(n)} — 통신·레이더 점검")
                continue
            if not present:
                continue
            if "guard" in roles:
                guarded.update(n.get("vents") or [])
            if "reentry" in roles:
                for s in sprays or []:
                    if s.start <= now < s.until:
                        until = datetime.fromtimestamp(s.until, KST).strftime("%m-%d %H:%M")
                        st.alarms.append(f"농약 재출입 경고: {self.label(n)} — {s.product} 살포 후 제한 시간 "
                                         f"({until} 까지). 보호구 착용 확인")
                        break
            if "night" in roles and self.night_armed and in_night(now, self.night["start"], self.night["end"]):
                st.alarms.append(f"야간 침입 감지: {self.label(n)}")

        for v in guarded:
            since = self._pause_since.setdefault(v, now)
            st.paused[v] = now - since
            st.reasons.append(f"사람 감지 → {v} 일시정지")
            if now - since >= self.pause_alarm:
                st.alarms.append(f"사람 감지로 {v} 정지 {int((now - since) // 60)}분째 — 현장 확인")
        for v in list(self._pause_since):
            if v not in guarded:
                del self._pause_since[v]
        return st
