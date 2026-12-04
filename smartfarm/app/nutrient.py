"""양액 관리: EC(비료 농도)·pH 자동 보정.

- 한 번에 조금씩 투입(펄스) → 교반 대기 → 재측정 반복
- 시간당 최대 투입 횟수 제한 (센서 고장 시 과투입 방지)
- 저수위·센서 이상 시 모든 펌프 정지
"""
from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Callable


@dataclass
class NutrientReading:
    ec: float        # dS/m
    ph: float
    water_temp: float  # ℃
    level_ok: bool   # 수위 정상 여부


@dataclass
class DosingCommand:
    pump_a: float = 0.0    # A액 투입 시간(초)
    pump_b: float = 0.0    # B액 투입 시간(초)
    pump_acid: float = 0.0  # 산 투입 시간(초)
    pump_base: float = 0.0  # 알칼리 투입 시간(초)
    reasons: tuple[str, ...] = ()
    alarms: tuple[str, ...] = ()


class NutrientController:
    def __init__(self, cfg: dict, clock: Callable[[], float] = time.monotonic):
        self.cfg = cfg
        self.clock = clock
        self._last_dose = -1e9
        self._dose_times: list[float] = []

    def step(self, r: NutrientReading | None) -> DosingCommand:
        c = self.cfg
        now = self.clock()
        if r is None:
            return DosingCommand(alarms=("양액 센서 값 없음",))
        if not r.level_ok:
            return DosingCommand(alarms=("양액 탱크 저수위 → 투입 정지",))
        if not (0.0 <= r.ec <= 10.0) or not (2.0 <= r.ph <= 12.0):
            return DosingCommand(alarms=(f"센서 이상치 EC={r.ec} pH={r.ph}",))

        alarms: list[str] = []
        if abs(r.ec - c["ec_target"]) > c["ec_alarm_band"]:
            alarms.append(f"EC 이탈 {r.ec} (목표 {c['ec_target']})")
        if abs(r.ph - c["ph_target"]) > c["ph_alarm_band"]:
            alarms.append(f"pH 이탈 {r.ph} (목표 {c['ph_target']})")

        if now - self._last_dose < c["mix_wait_sec"]:
            return DosingCommand(reasons=("교반 대기 중",), alarms=tuple(alarms))

        self._dose_times = [t for t in self._dose_times if now - t < 3600]
        if len(self._dose_times) >= c["max_doses_per_hour"]:
            alarms.append("시간당 최대 투입 횟수 초과 → 센서 점검 필요")
            return DosingCommand(alarms=tuple(alarms))

        cmd = DosingCommand()
        reasons: list[str] = []
        # EC 먼저 보정 (원액 투입이 pH를 바꾸므로)
        if r.ec < c["ec_target"] - c["ec_band"]:
            cmd.pump_a = cmd.pump_b = c["ec_dose_sec"]
            reasons.append(f"EC 낮음 {r.ec} → A/B {c['ec_dose_sec']}초")
        elif r.ec > c["ec_target"] + c["ec_band"]:
            alarms.append(f"EC 높음 {r.ec} → 원수 희석 필요")
        elif r.ph > c["ph_target"] + c["ph_band"]:
            cmd.pump_acid = c["ph_dose_sec"]
            reasons.append(f"pH 높음 {r.ph} → 산 {c['ph_dose_sec']}초")
        elif r.ph < c["ph_target"] - c["ph_band"]:
            cmd.pump_base = c["ph_dose_sec"]
            reasons.append(f"pH 낮음 {r.ph} → 알칼리 {c['ph_dose_sec']}초")

        if reasons:
            self._last_dose = now
            self._dose_times.append(now)
        cmd.reasons = tuple(reasons)
        cmd.alarms = tuple(alarms)
        return cmd
