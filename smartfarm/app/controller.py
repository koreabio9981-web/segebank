"""환경 제어 엔진: 팬 / 냉방 / 난방 / 포그.

원칙
1. 히스테리시스: 켜는 값과 끄는 값을 다르게 두어 잦은 ON/OFF 방지
2. 최소 가동·정지 시간: 압축기·모터 보호
3. 인터록: 냉방·난방 동시 금지, 결로 위험 시 포그 금지 등
4. 센서 이상 시 안전 상태로 전환
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Callable

from .psychro import AirState


class Hysteresis:
    """mode='high': 값이 on 이상이면 ON, off 이하이면 OFF (냉방, 포그 등)
    mode='low' : 값이 on 이하이면 ON, off 이상이면 OFF (난방 등)"""

    def __init__(self, on: float, off: float, mode: str):
        if mode == "high" and not off < on:
            raise ValueError(f"high 모드는 off({off}) < on({on}) 이어야 함")
        if mode == "low" and not on < off:
            raise ValueError(f"low 모드는 on({on}) < off({off}) 이어야 함")
        self.on, self.off, self.mode = on, off, mode
        self.state = False

    def update(self, value: float) -> bool:
        if self.mode == "high":
            if value >= self.on:
                self.state = True
            elif value <= self.off:
                self.state = False
        else:
            if value <= self.on:
                self.state = True
            elif value >= self.off:
                self.state = False
        return self.state


@dataclass
class Actuator:
    """최소 가동/정지 시간을 지키는 구동기 상태."""
    name: str
    min_on: float = 0.0
    min_off: float = 0.0
    state: bool = False
    changed_at: float = field(default=-1e9)

    def request(self, want: bool, now: float, force: bool = False) -> bool:
        if want == self.state:
            return self.state
        elapsed = now - self.changed_at
        hold = self.min_on if self.state else self.min_off
        if force or elapsed >= hold:
            self.state = want
            self.changed_at = now
        return self.state


@dataclass
class Decision:
    outputs: dict[str, bool]
    reasons: list[str]
    alarms: list[str]


class ClimateController:
    def __init__(self, cfg: dict, clock: Callable[[], float] = time.monotonic):
        self.cfg = cfg
        self.clock = clock
        sp = cfg["setpoints"]
        self.h_heat = Hysteresis(sp["heat_on"], sp["heat_off"], "low")
        self.h_cool = Hysteresis(sp["cool_on"], sp["cool_off"], "high")
        self.h_fan_t = Hysteresis(sp["fan_on"], sp["fan_off"], "high")
        # HD가 낮다 = 너무 습하다 → 환기
        self.h_fan_hd = Hysteresis(sp["hd_humid_on"], sp["hd_humid_off"], "low")
        # HD가 높다 = 너무 건조하다 → 포그
        self.h_fog = Hysteresis(sp["hd_fog_on"], sp["hd_fog_off"], "high")
        if not sp["heat_off"] < sp["cool_off"]:
            raise ValueError("난방 OFF 온도는 냉방 OFF 온도보다 낮아야 합니다")

        t = cfg["timing"]
        self.act = {
            "fan": Actuator("fan", t["fan_min_on"], t["fan_min_off"]),
            "cooler": Actuator("cooler", t["hvac_min_on"], t["hvac_min_off"]),
            "heater": Actuator("heater", t["hvac_min_on"], t["hvac_min_off"]),
            "fog": Actuator("fog", 0, 0),
        }
        self._fog_cycle_start: float | None = None

    def apply_setpoints(self, sp: dict) -> None:
        """운전 중 설정값 변경 (구동기 상태·타이머는 유지)."""
        if not sp["heat_off"] < sp["cool_off"]:
            raise ValueError("난방 OFF 온도는 냉방 OFF 온도보다 낮아야 합니다")
        pairs = [(self.h_heat, "heat_on", "heat_off", "low"), (self.h_cool, "cool_on", "cool_off", "high"),
                 (self.h_fan_t, "fan_on", "fan_off", "high"),
                 (self.h_fan_hd, "hd_humid_on", "hd_humid_off", "low"),
                 (self.h_fog, "hd_fog_on", "hd_fog_off", "high")]
        for h, on, off, mode in pairs:
            Hysteresis(sp[on], sp[off], mode)  # 순서 검증
        for h, on, off, _ in pairs:
            h.on, h.off = sp[on], sp[off]
        self.cfg["setpoints"] = dict(sp)

    # ------------------------------------------------------------------
    def safe_state(self, why: str) -> Decision:
        now = self.clock()
        safe = self.cfg["safe_state"]
        for name, act in self.act.items():
            act.request(bool(safe.get(name, False)), now, force=True)
        self._fog_cycle_start = None
        return Decision(self._outputs(), [f"안전 상태: {why}"], [why])

    def step(self, air: AirState | None, sensor_ok: bool = True) -> Decision:
        if air is None or not sensor_ok:
            return self.safe_state("센서 값 없음/이상")

        now = self.clock()
        sp = self.cfg["setpoints"]
        reasons: list[str] = []
        alarms: list[str] = []

        # --- 1) 온도 요청 -------------------------------------------------
        want_heat = self.h_heat.update(air.temp)
        want_cool = self.h_cool.update(air.temp)
        want_fan = self.h_fan_t.update(air.temp)
        if want_heat:
            reasons.append(f"난방: {air.temp}℃ ≤ {sp['heat_on']}℃")
        if want_cool:
            reasons.append(f"냉방: {air.temp}℃ ≥ {sp['cool_on']}℃")
        if want_fan:
            reasons.append(f"환기(온도): {air.temp}℃ ≥ {sp['fan_on']}℃")

        # --- 2) 습도(HD) 요청 --------------------------------------------
        humid_vent = False
        if self.h_fan_hd.update(air.hd):
            humid_vent = True
            reasons.append(f"환기(과습): HD {air.hd} ≤ {sp['hd_humid_on']}")

        # --- 3) 결로 방지 ------------------------------------------------
        dew_gap = air.temp - air.dew_point
        dew_risk = dew_gap < sp["dew_margin"]
        if dew_risk:
            humid_vent = True
            reasons.append(f"결로 위험: 온도-이슬점 {dew_gap:.1f}℃ < {sp['dew_margin']}℃")
            alarms.append("결로 위험")
            if air.temp < sp["cool_off"]:
                want_heat = True

        # 저온에서 제습 환기를 하면 온도가 떨어져 저온 피해 → 난방으로 제습 (상대습도 낮춤)
        if humid_vent:
            if air.temp < sp["heat_off"]:
                want_heat = True
                reasons.append(f"저온({air.temp}℃ < {sp['heat_off']}℃) → 제습 환기 대신 난방 제습")
            else:
                want_fan = True

        # --- 4) 포그 요청 + 인터록 ---------------------------------------
        want_fog = self.h_fog.update(air.hd)
        if want_fog:
            block = None
            if dew_risk:
                block = "결로 위험"
            elif air.temp < sp["fog_min_temp"]:
                block = f"저온({air.temp}℃ < {sp['fog_min_temp']}℃)"
            elif want_heat:
                block = "난방 중"
            if block:
                want_fog = False
                reasons.append(f"포그 차단: {block}")
            else:
                reasons.append(f"포그: HD {air.hd} ≥ {sp['hd_fog_on']}")
                # 포그로 가습 중이면 과습 환기는 하지 않음 (온도 환기는 유지)
                if not self.h_fan_t.state and not dew_risk:
                    want_fan = False
        want_fog = self._fog_pulse(want_fog, now)

        # --- 5) 냉·난방 상호 배제 ----------------------------------------
        if want_heat and want_cool:
            want_cool = False
            alarms.append("냉·난방 동시 요청 → 난방 우선")
        if want_cool and self.act["heater"].state:
            self.act["heater"].request(False, now, force=True)
        if want_heat and self.act["cooler"].state:
            self.act["cooler"].request(False, now, force=True)

        self.act["heater"].request(want_heat, now)
        self.act["cooler"].request(want_cool, now)
        self.act["fan"].request(want_fan, now)
        self.act["fog"].request(want_fog, now, force=True)

        # --- 6) 범위 알람 ------------------------------------------------
        al = self.cfg["alarms"]
        if air.temp >= al["temp_high"]:
            alarms.append(f"고온 {air.temp}℃")
        if air.temp <= al["temp_low"]:
            alarms.append(f"저온 {air.temp}℃")

        return Decision(self._outputs(), reasons, alarms)

    # ------------------------------------------------------------------
    def _fog_pulse(self, want: bool, now: float) -> bool:
        """포그는 연속 분무 대신 ON/OFF 주기로 분무 (잎 젖음 방지)."""
        if not want:
            self._fog_cycle_start = None
            return False
        t = self.cfg["timing"]
        on_s, off_s = t["fog_on_sec"], t["fog_off_sec"]
        if self._fog_cycle_start is None:
            self._fog_cycle_start = now
        phase = (now - self._fog_cycle_start) % (on_s + off_s)
        return phase < on_s

    def _outputs(self) -> dict[str, bool]:
        return {k: a.state for k, a in self.act.items()}
