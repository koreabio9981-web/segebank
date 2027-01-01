"""환경 제어 엔진: 천창·측창 / 팬 / 냉방 / 난방 / 포그.

원칙
1. 히스테리시스: 켜는 값과 끄는 값을 다르게 두어 잦은 ON/OFF 방지
2. 최소 가동·정지 시간: 압축기·모터 보호
3. 인터록: 냉방·난방 동시 금지, 결로 위험 시 포그 금지 등
4. 센서 이상 시 안전 상태로 전환
5. 창이 있는 온실(climate.vents)은 창 환기 우선: 천창 → 측창 → 배기팬(2단계).
   히트펌프 냉방은 비·바람으로 창을 닫았을 때만 (창 열고 냉방하면 에너지 낭비)
6. 외부 기상대: 풍향으로 바람 받는 창을 먼저 닫고, 강설 시 창을 닫고 난방을 올려 지붕 눈을 녹임,
   일사가 없으면(밤) 포그 금지, 적설·호우·기상 센서 이상 알람
7. 차광커튼: 커튼이 없을 때의 실내 광량(5분 평균)이 강하거나, 고온 + 강광, 오늘 누적광량 충분 → 펼침.
   강설 시 걷음(지붕 눈 녹이기). 위치는 창과 같은 시간 기반 추정
8. 육묘 구역 관수: 일사 적산 + 시간 보완 (app/irrigation.py). 환경 센서가 고장 나도 관수는 계속
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Callable

from .irrigation import NurseryIrrigation
from .psychro import AirState
from .vents import Vent, vent_targets
from .weather import NAMES as WX_NAMES, WeatherStation

VENT_LABELS = {"roof": "천창", "side_a": "북측창", "side_b": "남측창", "shade": "차광커튼"}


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
    positions: dict[str, float] = field(default_factory=dict)   # 창 추정 개도 %
    weather: dict | None = None                                  # 처리된 기상 값


class ClimateController:
    def __init__(self, cfg: dict, clock: Callable[[], float] = time.monotonic,
                 wall_clock: Callable[[], float] | None = None):
        """wall_clock: 실제 시각(일 누적 초기화용). 없으면 clock 을 그대로 쓴다."""
        self.cfg = cfg
        self.clock = clock
        self.wx = WeatherStation(cfg.get("weather"), wall_clock or clock)
        self.irr = NurseryIrrigation(cfg.get("irrigation") or {})
        sh = cfg.get("shade") or {}
        self.shade: Vent | None = None
        if sh.get("enabled"):
            self.shade = Vent("shade", sh["travel_sec"], sh.get("min_move_pct", 5), sh.get("overrun_sec", 10),
                              sh.get("reverse_delay_sec", 3), sh.get("hold_sec", 300))
        self._shade_on = False
        self._ppfd_avg: float | None = None
        self._irr_out: dict[str, bool] = self.irr.outputs_off()
        self._snow_heat = False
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
        self._humid_until = -1e9
        self._t_vent: float | None = None
        self._t_last = 0.0
        self._paused: dict[str, float] = {}

        v = cfg.get("vents") or {}
        self.vents: dict[str, Vent] = {}
        if v.get("enabled"):
            if "vent_on" not in sp:
                raise ValueError("창 제어를 쓰려면 setpoints.vent_on 이 필요합니다")
            sides = v.get("sides") or {"side_a": {}, "side_b": {}}
            for name in ("roof", *sides):
                travel = v["roof_travel_sec"] if name == "roof" else v["side_travel_sec"]
                self.vents[name] = Vent(name, travel, v.get("min_move_pct", 5),
                                        v.get("overrun_sec", 10), v.get("reverse_delay_sec", 3),
                                        v.get("hold_sec", 60),
                                        label=VENT_LABELS.get(name, name))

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
    def _hold(self, name: str, urgent: bool, urgent_max: float, reasons: list, alarms: list | None) -> bool:
        """사람 감지로 이 창·커튼을 멈춰야 하는지."""
        if name not in self._paused:
            return False
        if urgent and self._paused[name] >= urgent_max:
            if alarms is not None:
                alarms.append(f"사람 감지 중이지만 비·강풍으로 {VENT_LABELS.get(name, name)} 닫음 — 현장 주의")
            return False
        reasons.append(f"사람 감지 → {VENT_LABELS.get(name, name)} 일시정지")
        return True

    def safe_state(self, why: str) -> Decision:
        now = self.clock()
        safe = self.cfg["safe_state"]
        for name, act in self.act.items():
            act.request(bool(safe.get(name, False)), now, force=True)
        self._fog_cycle_start = None
        for vent in self.vents.values():   # 창은 그 자리에 멈춤
            vent.stop(now)
        if self.shade:
            self.shade.stop(now)
        return Decision(self._outputs(), [f"안전 상태: {why}"], [why], self._positions())

    def step(self, air: AirState | None, sensor_ok: bool = True,
             weather: dict | None = None, limits: dict | None = None,
             paused: dict[str, float] | None = None, urgent_max_pause: float = 120.0) -> Decision:
        """weather: 기상대 원시 값 {"wind", "wind_dir", "rain", "rain_mm", "solar", "snow_cm", ...}
        (없으면 None → 온도·습도로만 제어).
        limits: 창 리밋 스위치 {"roof": ([열림 4개], [닫힘 4개])} (없으면 시간으로만 위치 추정).
        paused: 사람 감지로 멈출 창·커튼 {"side_a": 멈춘 지 초} (app/presence.py).
          비·강풍 닫힘(급함)은 urgent_max_pause 초까지만 기다리고 닫는다."""
        limits = limits or {}
        self._paused = paused or {}
        wx = self.wx.update(weather, self.shade.pos if self.shade else 0.0)
        # 육묘 관수는 환경 센서와 무관하게 계속 (일사계만 사용)
        self._irr_out, irr_reasons = self.irr.step(self.wx.clock(), (wx or {}).get("solar"))
        if air is None or not sensor_ok:
            d = self.safe_state("센서 값 없음/이상")
            d.weather = wx
            d.reasons += irr_reasons
            return d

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

        # 강설: 지붕 눈을 녹이도록 난방 온도를 올림 (비닐온실 붕괴 방지)
        wc = self.cfg.get("weather") or {}
        if wx and wx.get("snowing"):
            heat_c = wc.get("snow_heat_c", 15.0)
            if air.temp <= heat_c:
                self._snow_heat = True
            elif air.temp >= heat_c + 1.0:
                self._snow_heat = False
            if self._snow_heat:
                want_heat = True
                reasons.append(f"강설 → 융설 난방 ({air.temp}℃ < {heat_c}℃)")
        else:
            self._snow_heat = False

        # 저온에서 제습 환기를 하면 온도가 떨어져 저온 피해 → 난방으로 제습 (상대습도 낮춤)
        humid_raw = humid_vent
        if humid_vent and air.temp < sp["heat_off"]:
            want_heat = True
            reasons.append(f"저온({air.temp}℃ < {sp['heat_off']}℃) → 제습 환기 대신 난방 제습")
            humid_vent = False

        # 창 환기 (창이 있는 온실)
        vent_blocked = False
        if self.vents:
            v = self.cfg["vents"]
            # 과습 제습 환기(천창 조금 열기)는 한 번 시작하면 humid_hold_sec 동안 유지.
            # 난방과 번갈아 켜지며 창이 자꾸 여닫히는 것을 막고, 그동안은 '난방 + 제습 환기'로 운전
            if humid_raw and air.temp >= sp["heat_off"]:
                self._humid_until = now + v.get("humid_hold_sec", 600)
            humid_roof = now < self._humid_until and air.temp >= sp["heat_on"] - 1.0  # 1℃ 여유
            # 창 개도는 5분 평균 온도로 정함 (센서 잡음·창 자체 영향으로 계속 움직이지 않도록)
            tau = v.get("temp_filter_sec", 300)
            if self._t_vent is None:
                self._t_vent = air.temp
            else:
                dt = max(0.0, now - self._t_last)
                self._t_vent += (air.temp - self._t_vent) * dt / (tau + dt)
            self._t_last = now
            targets, vr, vent_blocked = vent_targets(
                round(self._t_vent, 2), sp, v, humid_vent=humid_roof, heating=want_heat, weather=wx)
            reasons += vr
            for name, vent in self.vents.items():
                if self._hold(name, vent_blocked, urgent_max_pause, reasons, alarms):
                    vent.stop(now)
                    continue
                vent.update(targets.get(name, 0.0), now, urgent=vent_blocked, limits=limits.get(name))
            # 과습 환기는 천창으로. 비·바람으로 창을 못 열 때만 배기팬
            if humid_vent and vent_blocked:
                want_fan = True
            # 창으로 환기할 수 있으면 히트펌프 냉방은 하지 않음
            if want_cool and not vent_blocked:
                want_cool = False
                reasons.append("냉방 대신 창 환기 (창 닫힘 시에만 냉방)")
        elif humid_vent:
            want_fan = True

        # 차광커튼
        if self.shade:
            self._shade_step(now, air, wx, reasons)
        reasons += irr_reasons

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
            elif wx and "solar" in wx and wx["solar"] < wc.get("fog_min_solar", 50):
                block = f"일사 부족({wx['solar']:.0f} W/m²) — 밤·흐린 날 포그 금지"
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
        for vent in self.vents.values():
            alarms += vent.limit_alarms
        al = self.cfg["alarms"]
        if air.temp >= al["temp_high"]:
            alarms.append(f"고온 {air.temp}℃")
        if air.temp <= al["temp_low"]:
            alarms.append(f"저온 {air.temp}℃")
        if wx:
            wind = wx.get("wind")
            if wind is not None and wind >= al.get("wind_high", 1e9):
                alarms.append(f"강풍 {wind} m/s")
            snow = wx.get("snow_cm")
            if snow is not None and snow >= al.get("snow_crit_cm", 1e9):
                alarms.append(f"적설 한계 {snow:.0f} cm — 지붕 하중 확인")
            elif snow is not None and snow >= al.get("snow_warn_cm", 1e9):
                alarms.append(f"눈 쌓임 {snow:.0f} cm")
            if wx.get("rain_rate", 0) >= al.get("rain_heavy_mmh", 1e9):
                alarms.append(f"호우 {wx['rain_rate']} mm/h")
            if wx.get("faults"):
                alarms.append("기상센서 이상: " + ", ".join(WX_NAMES.get(f, f) for f in wx["faults"]))

        return Decision(self._outputs(), reasons, alarms, self._positions(), wx)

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

    def _shade_step(self, now: float, air: AirState, wx: dict | None, reasons: list[str]) -> None:
        """차광커튼 목표: 0 = 걷음, deploy_pct = 펼침.

        판단에는 '커튼이 없을 때의 실내 광량'(ppfd_open)을 쓴다. 실측 광량은 커튼을 치면 떨어지므로
        그것으로 판단하면 쳤다 걷었다를 반복하기 때문이다."""
        sh = self.cfg["shade"]
        w = wx or {}
        p_now = w.get("ppfd_open")
        if p_now is None:
            self._shade_on, self._ppfd_avg = False, None
            target = 0.0
            reasons.append("광량 값 없음 → 차광커튼 걷음")
        else:
            tau = sh.get("avg_sec", 300)
            if self._ppfd_avg is None:
                self._ppfd_avg = p_now
            else:
                self._ppfd_avg += (p_now - self._ppfd_avg) * 10 / (tau + 10)
            p = self._ppfd_avg
            dli = w.get("dli", 0.0)
            hot = air.temp >= sh["temp_on"] and p >= sh["temp_ppfd"]
            enough = dli >= sh["dli_cap"] and p >= sh["dli_ppfd"]
            if not self._shade_on and (p >= sh["ppfd_on"] or hot or enough):
                self._shade_on = True
            elif self._shade_on and p <= sh["ppfd_off"] and not enough \
                    and not (air.temp >= sh["temp_on"] - 1.0 and p >= sh["temp_ppfd"]):
                self._shade_on = False
            if w.get("snowing"):
                self._shade_on = False
                reasons.append("강설 → 차광커튼 걷음 (난방열이 지붕에 닿게)")
            target = sh["deploy_pct"] if self._shade_on else 0.0
            if self._shade_on:
                why = (f"광량 {p:.0f} ≥ {sh['ppfd_on']}" if p >= sh["ppfd_on"] else
                       f"고온 {air.temp}℃ + 광량 {p:.0f}" if hot else f"누적광량 {dli:.1f} ≥ {sh['dli_cap']} mol")
                reasons.append(f"차광커튼 {target:.0f}%: {why}")
        if self._hold("shade", False, 0.0, reasons, None):
            self.shade.stop(now)
            return
        self.shade.update(target, now)

    def _outputs(self) -> dict[str, bool]:
        out = {k: a.state for k, a in self.act.items()}
        for name, vent in self.vents.items():
            out[f"{name}_open"], out[f"{name}_close"] = vent._outputs()
        if self.shade:
            out["shade_deploy"], out["shade_retract"] = self.shade._outputs()
        out.update(self._irr_out)
        return out

    def _positions(self) -> dict[str, float]:
        pos = {name: round(v.pos, 1) for name, v in self.vents.items()}
        if self.shade:
            pos["shade"] = round(self.shade.pos, 1)
        return pos
