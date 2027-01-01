"""NFT(박막 순환식) 양액 관리.

NFT는 얕은 베드에 양액을 계속 흘려보내므로 다음이 핵심이다.
1. 순환펌프 감시 — 펌프가 멈추거나 막히면 뿌리가 수십 분 안에 마른다 (최우선 알람)
2. 원수 자동 보충 — 증발·흡수로 탱크 수위가 계속 줄어든다
3. EC·pH 보정 — 보충 후 교반을 기다렸다가 소량씩 투입
4. 양액 수온 — 고수온은 용존산소 부족·뿌리 갈변의 주 원인
5. 순환 방식 — continuous(상시) / interval(간헐) / solar(일사 연동: 해가 있으면 상시, 밤·흐리면 간헐)
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Callable

from .controller import Hysteresis


@dataclass
class NutrientReading:
    ec: float                  # dS/m
    ph: float
    water_temp: float          # ℃
    level_ok: bool             # False = 최저 수위(펌프 공회전 위험)
    refill_needed: bool = False  # 보충 수위 이하
    tank_full: bool = False      # 만수위
    flow_lpm: float | None = None  # 순환 유량 L/min (유량계 없으면 None)


@dataclass
class NutrientCommand:
    # 펄스 투입 (초)
    pump_a: float = 0.0
    pump_b: float = 0.0
    pump_acid: float = 0.0
    pump_base: float = 0.0
    dilute: float = 0.0        # 희석용 원수 밸브
    # 상태 출력 (ON/OFF 유지)
    states: dict[str, bool] = field(default_factory=dict)
    reasons: list[str] = field(default_factory=list)
    alarms: list[str] = field(default_factory=list)
    critical: bool = False     # 즉시 현장 확인이 필요한 알람이 있음
    critical_alarms: list[str] = field(default_factory=list)

    def crit(self, msg: str) -> None:
        """긴급 알람 추가."""
        self.alarms.append(msg)
        self.critical_alarms.append(msg)
        self.critical = True


class NutrientController:
    def __init__(self, cfg: dict, clock: Callable[[], float] = time.monotonic):
        self.cfg = cfg
        self.clock = clock
        n = cfg["nft"]
        self.h_chiller = Hysteresis(n["chiller_on"], n["chiller_off"], "high")
        self.h_wheater = Hysteresis(n["water_heater_on"], n["water_heater_off"], "low")
        self._last_dose = -1e9
        self._dose_times: list[float] = []
        self._pump_on_since: float | None = None
        self._refill_since: float | None = None
        self._refill_fault = False
        self._cycle_start = clock()
        self._sunny = True

    def apply_config(self, cfg: dict) -> None:
        """운전 중 목표값 변경 (투입 이력·타이머는 유지)."""
        n = cfg["nft"]
        chiller = Hysteresis(n["chiller_on"], n["chiller_off"], "high")
        wheater = Hysteresis(n["water_heater_on"], n["water_heater_off"], "low")
        self.h_chiller.on, self.h_chiller.off = chiller.on, chiller.off
        self.h_wheater.on, self.h_wheater.off = wheater.on, wheater.off
        self.cfg = cfg

    # ------------------------------------------------------------------
    def step(self, r: NutrientReading | None, solar: float | None = None) -> NutrientCommand:
        """solar: 외부 일사 W/m² (circulation_mode: solar 일 때 사용, 없으면 상시 순환)."""
        now = self.clock()
        cmd = NutrientCommand()

        if r is None:
            # 센서를 못 읽어도 순환은 유지 (펌프 정지가 가장 위험)
            cmd.states = self._states(circulation=True)
            cmd.crit("양액 센서 값 없음 → 순환만 유지")
            return cmd

        circ = self._circulation(r, now, cmd, solar)
        refill = self._refill(r, now, cmd)
        chiller, wheater = self._water_temp(r, cmd)
        cmd.states = self._states(circ, refill, chiller, wheater)

        if circ and not refill:
            self._dosing(r, now, cmd)
        elif refill:
            cmd.reasons.append("원수 보충 중 → 투입 보류")
        else:
            cmd.reasons.append("순환 정지 상태 → 투입 보류(교반 불가)")
        return cmd

    # ------------------------------------------------------------------
    def _circulation(self, r: NutrientReading, now: float, cmd: NutrientCommand,
                     solar: float | None = None) -> bool:
        n = self.cfg["nft"]
        if not r.level_ok:
            self._pump_on_since = None
            cmd.crit("탱크 최저 수위 → 순환펌프 정지(공회전 방지), 뿌리 건조 위험")
            return False

        want = True
        mode = n["circulation_mode"]
        if mode == "solar":
            if solar is None:
                mode = "continuous"
                cmd.reasons.append("일사 값 없음 → 상시 순환 (안전 쪽)")
            else:
                was = self._sunny
                if solar >= n["solar_on_w"]:
                    self._sunny = True
                elif solar <= n["solar_off_w"]:
                    self._sunny = False
                if was and not self._sunny:
                    self._cycle_start = now          # 간헐 시작은 '순환'부터
                mode = "continuous" if self._sunny else "interval"
                if not self._sunny:
                    cmd.reasons.append(f"일사 {solar:.0f} W/m² 약함 → 간헐 순환")
        if mode == "interval":
            period = (n["interval_on_min"] + n["interval_off_min"]) * 60
            want = (now - self._cycle_start) % period < n["interval_on_min"] * 60

        if not want:
            self._pump_on_since = None
            return False
        if self._pump_on_since is None:
            self._pump_on_since = now

        if r.flow_lpm is not None and now - self._pump_on_since >= n["flow_grace_sec"]:
            if r.flow_lpm < n["flow_min_lpm"]:
                cmd.crit(f"순환 유량 부족 {r.flow_lpm} L/min < {n['flow_min_lpm']} "
                                  "→ 펌프 고장·배관 막힘 점검")
        return True

    def _refill(self, r: NutrientReading, now: float, cmd: NutrientCommand) -> bool:
        n = self.cfg["nft"]
        refilling = self._refill_since is not None
        # 저수위 플로트에서 시작 → 만수위 플로트에서 정지 (밸브 잦은 개폐 방지)
        keep_going = refilling and n.get("refill_until_full", True)
        if r.tank_full or (not r.refill_needed and not keep_going):
            if refilling:
                # 보충 끝 → 교반 시간 확보 후 투입
                self._last_dose = now
                cmd.reasons.append("원수 보충 완료 → 교반 대기")
            self._refill_since = None
            self._refill_fault = False
            return False
        if self._refill_fault:
            cmd.crit("원수 보충 시간 초과 → 밸브 잠금 유지(수위센서·누수 점검)")
            return False
        if self._refill_since is None:
            self._refill_since = now
        if now - self._refill_since > n["refill_max_sec"]:
            self._refill_fault = True
            self._refill_since = None
            cmd.crit("원수 보충 시간 초과 → 밸브 잠금(수위센서·누수 점검)")
            return False
        cmd.reasons.append("수위 낮음 → 원수 보충")
        return True

    def _water_temp(self, r: NutrientReading, cmd: NutrientCommand) -> tuple[bool, bool]:
        n = self.cfg["nft"]
        chiller = self.h_chiller.update(r.water_temp)
        wheater = self.h_wheater.update(r.water_temp)
        if chiller and wheater:
            wheater = False
        if r.water_temp >= n["water_temp_alarm_high"]:
            cmd.alarms.append(f"양액 고수온 {r.water_temp}℃ → 용존산소 부족·뿌리 갈변 위험")
        if r.water_temp <= n["water_temp_alarm_low"]:
            cmd.alarms.append(f"양액 저수온 {r.water_temp}℃")
        return chiller, wheater

    def _dosing(self, r: NutrientReading, now: float, cmd: NutrientCommand) -> None:
        c = self.cfg
        if not (0.0 <= r.ec <= 10.0) or not (2.0 <= r.ph <= 12.0):
            cmd.alarms.append(f"센서 이상치 EC={r.ec} pH={r.ph} → 투입 중지")
            return
        if abs(r.ec - c["ec_target"]) > c["ec_alarm_band"]:
            cmd.alarms.append(f"EC 이탈 {r.ec} (목표 {c['ec_target']})")
        if abs(r.ph - c["ph_target"]) > c["ph_alarm_band"]:
            cmd.alarms.append(f"pH 이탈 {r.ph} (목표 {c['ph_target']})")

        if now - self._last_dose < c["mix_wait_sec"]:
            cmd.reasons.append("교반 대기 중")
            return
        self._dose_times = [t for t in self._dose_times if now - t < 3600]
        if len(self._dose_times) >= c["max_doses_per_hour"]:
            cmd.alarms.append("시간당 최대 투입 횟수 초과 → 센서 점검 필요")
            return

        # EC 먼저 (원액·원수 투입이 pH를 바꾸므로)
        if r.ec < c["ec_target"] - c["ec_band"]:
            cmd.pump_a = cmd.pump_b = c["ec_dose_sec"]
            cmd.reasons.append(f"EC 낮음 {r.ec} → A/B {c['ec_dose_sec']}초")
        elif r.ec > c["ec_target"] + c["ec_band"]:
            if r.tank_full:
                cmd.alarms.append(f"EC 높음 {r.ec} + 만수위 → 일부 배출 후 희석 필요")
            else:
                cmd.dilute = c["dilute_sec"]
                cmd.reasons.append(f"EC 높음 {r.ec} → 원수 희석 {c['dilute_sec']}초")
        elif r.ph > c["ph_target"] + c["ph_band"]:
            cmd.pump_acid = c["ph_dose_sec"]
            cmd.reasons.append(f"pH 높음 {r.ph} → 산 {c['ph_dose_sec']}초")
        elif r.ph < c["ph_target"] - c["ph_band"]:
            cmd.pump_base = c["ph_dose_sec"]
            cmd.reasons.append(f"pH 낮음 {r.ph} → 알칼리 {c['ph_dose_sec']}초")

        if any((cmd.pump_a, cmd.pump_acid, cmd.pump_base, cmd.dilute)):
            self._last_dose = now
            self._dose_times.append(now)

    @staticmethod
    def _states(circulation=False, refill=False, chiller=False, water_heater=False) -> dict:
        return {"circulation": circulation, "refill_valve": refill,
                "chiller": chiller, "water_heater": water_heater}
