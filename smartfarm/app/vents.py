"""천창·측창 개폐 제어 (정·역회전 감속모터 / 권취식 개폐기).

위치 센서가 없는 일반 개폐기를 전제로, '움직인 시간 ÷ 전체 이동 시간'으로 개도(%)를 추정한다.
- 완전 닫힘(0 %)·완전 열림(100 %)으로 갈 때는 추정값보다 overrun_sec 더 돌려
  모터 내장 리밋 스위치에 닿게 하고, 그 순간 위치를 0 / 100 으로 다시 맞춘다(오차 누적 방지).
- 프로그램 시작 시 위치를 모르므로 먼저 완전히 닫아 위치를 맞춘다.
- 열림·닫힘 출력은 동시에 켜지지 않고, 방향을 바꿀 때는 reverse_delay_sec 쉰다(모터 보호).
- 목표와 추정 위치 차이가 min_move_pct 미만이면 움직이지 않고, 멈춘 뒤 hold_sec 동안은
  다시 움직이지 않는다(잦은 미세 동작 방지). 비·강풍으로 닫을 때는 기다리지 않는다.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from .weather import angle_diff, dir_name


@dataclass
class Vent:
    name: str
    travel_sec: float              # 완전 닫힘 → 완전 열림 시간
    min_move_pct: float = 5.0
    overrun_sec: float = 10.0
    reverse_delay_sec: float = 3.0
    hold_sec: float = 60.0         # 한 번 멈춘 뒤 다음 이동까지 최소 대기 (잦은 동작 방지)
    pos: float = 0.0               # 추정 개도 %
    calibrated: bool = False
    direction: int = 0             # +1 여는 중, -1 닫는 중, 0 정지
    target: float = 0.0
    _last: float | None = field(default=None, repr=False)
    _stopped_at: float = field(default=-1e9, repr=False)
    _edge_time: float = field(default=0.0, repr=False)

    def update(self, target: float, now: float, urgent: bool = False) -> tuple[bool, bool]:
        """목표 개도로 한 단계 진행 → (열림 출력, 닫힘 출력).
        urgent=True(비·강풍)면 hold_sec 를 기다리지 않고 바로 움직인다."""
        dt = 0.0 if self._last is None else max(0.0, now - self._last)
        self._last = now
        if not self.calibrated:
            target = 0.0
        self.target = max(0.0, min(100.0, target))

        # 1) 움직인 만큼 위치 추정
        if self.direction:
            self._advance(dt)

            # 2) 멈출지 판단
            if self.direction > 0:
                done = (self.target >= 100.0 and self.pos >= 100.0 and self._edge_time >= self.overrun_sec) \
                    or (self.target < 100.0 and self.pos >= self.target)
            else:
                done = (self.target <= 0.0 and self.pos <= 0.0 and self._edge_time >= self.overrun_sec) \
                    or (self.target > 0.0 and self.pos <= self.target)
            if done:
                if self.direction < 0 and self.target <= 0.0:
                    self.calibrated = True
                self._stop(now)
            return self._outputs()

        # 3) 정지 상태 → 움직일지 판단
        wait = self.reverse_delay_sec if urgent or not self.calibrated else max(self.reverse_delay_sec,
                                                                                 self.hold_sec)
        if now - self._stopped_at < wait:
            return self._outputs()
        diff = self.target - self.pos
        to_edge = (self.target >= 100.0 and self.pos < 100.0) or (self.target <= 0.0 and self.pos > 0.0)
        if not self.calibrated:
            self.pos, to_edge, diff = 100.0, True, -100.0   # 위치 모름 → 끝까지 닫기
        if to_edge or abs(diff) >= self.min_move_pct:
            self.direction = 1 if diff > 0 else -1
            self._edge_time = 0.0
        return self._outputs()

    def stop(self, now: float) -> tuple[bool, bool]:
        """즉시 정지(센서 이상·비상). 위치 추정은 유지."""
        if self._last is not None and self.direction:
            self._advance(max(0.0, now - self._last))
            self._stop(now)
        self._last = now
        return self._outputs()

    def _advance(self, dt: float) -> None:
        raw = self.pos + self.direction * dt / self.travel_sec * 100.0
        if raw > 100.0:
            self._edge_time += (raw - 100.0) / 100.0 * self.travel_sec
            raw = 100.0
        elif raw < 0.0:
            self._edge_time += -raw / 100.0 * self.travel_sec
            raw = 0.0
        self.pos = raw

    def _stop(self, now: float) -> None:
        self.direction = 0
        self._stopped_at = now
        self._edge_time = 0.0

    def _outputs(self) -> tuple[bool, bool]:
        return self.direction > 0, self.direction < 0


def clamp_pct(x: float) -> float:
    return max(0.0, min(100.0, x))


def windward(wind_dir: float | None, facing: float) -> bool:
    """창이 바람을 정면으로 받는지 (바람이 불어오는 방향과 창이 향한 방향 차이 < 90°).
    풍향을 모르면 바람을 받는 것으로 본다(안전 쪽)."""
    if wind_dir is None:
        return True
    return angle_diff(wind_dir, facing) < 90.0


def vent_targets(temp: float, sp: dict, v: dict, *, humid_vent: bool, heating: bool,
                 weather: dict | None) -> tuple[dict[str, float], list[str], bool]:
    """온도·습도·날씨로 천창·측창 목표 개도를 정한다.

    돌려주는 값: ({"roof": %, "side_a": %, "side_b": %}, 이유 목록, 날씨 때문에 닫혔는지)
    - 천창이 먼저 열리고(따뜻한 공기는 위로), 측창은 side_offset ℃ 더 높을 때부터 연다.
    - 난방 중에는 닫는다. 단 과습 제습 중이면 천창만 humid_pct 만큼 연다(난방 + 제습 환기).
    - 비: 천창 닫음. 측창은 바람 받는 쪽 닫고, 반대쪽만 rain_side_max % 까지.
    - 바람 ≥ wind_limit: 바람 받는 천창은 wind_roof_max, 반대 방향이면 wind_roof_max_lee 까지.
      바람 받는 측창은 wind_side_max 까지 (반대쪽 측창은 온도대로 열어 환기 유지).
    - 강풍 ≥ wind_close, 강설: 모두 닫음.
    - 풍속계 고장: 바람이 wind_limit 인 것으로 보고 제한.
    """
    reasons: list[str] = []
    step = v.get("target_step_pct", 10)
    sides = v.get("sides") or {"side_a": {"label": "측창A", "facing": 0},
                               "side_b": {"label": "측창B", "facing": 180}}
    roof = clamp_pct((temp - sp["vent_on"]) / v["span_c"] * 100)
    side = clamp_pct((temp - sp["vent_on"] - v["side_offset_c"]) / v["span_c"] * 100)
    if roof > 0:
        reasons.append(f"천창 {roof:.0f}%: {temp}℃ ≥ {sp['vent_on']}℃")
    if heating:
        if roof > (v["humid_pct"] if humid_vent else 0) or side:
            reasons.append("난방 중 → 창 닫음" + (" (제습용 천창만 조금)" if humid_vent else ""))
        roof, side = 0.0, 0.0
    if humid_vent and roof < v["humid_pct"]:
        roof = v["humid_pct"]
        reasons.append(f"천창 {roof:.0f}%: 과습 제습 환기")
    t = {"roof": roof, **{k: side for k in sides}}

    blocked = False
    w = weather or {}
    wind = w.get("wind")
    wdir = w.get("wind_dir_avg", w.get("wind_dir"))
    if wind is None and "wind" in w.get("faults", []):
        wind = v["wind_limit_ms"]
        reasons.append("풍속계 이상 → 바람 센 것으로 보고 창 제한")
    if (wind is not None and wind >= v["wind_close_ms"]) or w.get("snowing"):
        if any(t.values()):
            reasons.append(f"강풍 {wind} m/s → 창 모두 닫음" if not w.get("snowing") else "강설 → 창 모두 닫음")
        t = {k: 0.0 for k in t}
        blocked = True
    else:
        if w.get("rain"):
            if t["roof"]:
                reasons.append("강우 → 천창 닫음")
            t["roof"] = 0.0
            for k, s in sides.items():
                hit = windward(wdir, s["facing"]) if wind is not None and wind >= 2.0 else False
                t[k] = 0.0 if hit else min(t[k], v["rain_side_max"])
            blocked = True
        if wind is not None and wind >= v["wind_limit_ms"]:
            hit_roof = windward(wdir, v.get("roof_facing", 180))
            cap = v["wind_roof_max"] if hit_roof else v.get("wind_roof_max_lee", v["wind_roof_max"])
            t["roof"] = min(t["roof"], cap)
            reasons.append(f"바람 {wind} m/s"
                           + (f" ({dir_name(wdir)}풍)" if wdir is not None else "")
                           + f" → 천창 {cap}% 이하")
            for k, s in sides.items():
                if windward(wdir, s["facing"]):
                    t[k] = min(t[k], v.get("wind_side_max", 30))
                    reasons.append(f"{s['label']} 바람 받음 → {v.get('wind_side_max', 30)}% 이하")
    # 잦은 미세 이동을 막도록 목표를 step % 단위로 맞춤 (0·100 은 그대로)
    t = {k: round(x / step) * step for k, x in t.items()}
    return t, reasons, blocked
