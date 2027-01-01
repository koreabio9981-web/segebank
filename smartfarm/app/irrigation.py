"""육묘 구역 관수 (일사 비례 + 시간 보완).

- 외부 일사를 적산(J/cm²)해서 solar_j_cm2 만큼 쌓일 때마다 1회 관수 (해가 강할수록 자주)
- 흐린 날에도 max_interval_min 이 지나면 관수 (육묘 트레이는 작아서 금방 마름)
- 관수 사이 최소 간격 min_interval_min, 하루 최대 max_per_day 회
- 관수 시간대 start_hour ~ end_hour (밤 관수는 웃자람·병 발생 원인)
- 구역은 한 번에 하나씩 순서대로 연다 (가압펌프 용량·수압 확보)
- 일사계가 없거나 고장이면 시간 간격(max_interval_min)으로만 관수
가압은 압력 스위치 내장 자동 가압펌프가 맡는다 (밸브가 열리면 저절로 돎) → 제어 출력은 구역 밸브만.
"""
from __future__ import annotations


class NurseryIrrigation:
    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.zones: list[dict] = cfg.get("zones", [])
        self.acc = 0.0                       # 마지막 관수 뒤 일사 적산 J/cm²
        self.last_end: float | None = None   # 마지막 관수 끝난 시각
        self.count = 0                       # 오늘 관수 횟수
        self._day: int | None = None
        self._queue: list[tuple[str, float]] = []   # (출력 이름, 끝나는 시각)
        self._t_last: float | None = None
        self.reason = ""

    def _local(self, now: float) -> tuple[int, float]:
        h = now / 3600 + self.cfg.get("tz_offset_h", 9)
        return int(h // 24), h % 24

    def outputs_off(self) -> dict[str, bool]:
        if not self.cfg.get("enabled"):
            return {}                         # 관수 미사용 → 출력 없음
        return {z["output"]: False for z in self.zones}

    def step(self, now: float, solar: float | None) -> tuple[dict[str, bool], list[str]]:
        """→ (구역 밸브 출력, 이유). now 는 실제 시각(초)."""
        c = self.cfg
        reasons: list[str] = []
        out = self.outputs_off()
        if not c.get("enabled") or not self.zones:
            return out, reasons
        day, hour = self._local(now)
        if self._day != day:
            self._day, self.count, self.acc = day, 0, 0.0
        dt = 0.0 if self._t_last is None else max(0.0, min(now - self._t_last, 600.0))
        self._t_last = now
        if solar is not None and solar > 0:
            self.acc += solar * dt / 1e4

        # 진행 중인 관수
        while self._queue and now >= self._queue[0][1]:
            self._queue.pop(0)
            if self._queue:                    # 다음 구역은 지금부터 시간 계산
                name = self._queue[0][0]
                sec = next(z["sec"] for z in self.zones if z["output"] == name)
                self._queue[0] = (name, now + sec)
            else:
                self.last_end = now
        if self._queue:
            name = self._queue[0][0]
            out[name] = True
            label = next(z["name"] for z in self.zones if z["output"] == name)
            reasons.append(f"육묘 관수 중: {label}")
            return out, reasons

        # 새 관수 시작 판단
        if not (c["start_hour"] <= hour < c["end_hour"]):
            return out, reasons
        if self.count >= c["max_per_day"]:
            return out, reasons
        since = None if self.last_end is None else (now - self.last_end) / 60
        if since is not None and since < c["min_interval_min"]:
            return out, reasons
        why = None
        if solar is not None and self.acc >= c["solar_j_cm2"]:
            why = f"일사 적산 {self.acc:.0f} J/cm² ≥ {c['solar_j_cm2']}"
        elif since is None:
            why = "오늘 첫 관수"
        elif since >= c["max_interval_min"]:
            why = f"관수 간격 {since:.0f}분 ≥ {c['max_interval_min']}분 (흐린 날 보완)"
        if why is None:
            return out, reasons
        self.acc = 0.0
        self.count += 1
        first = self.zones[0]
        self._queue = [(first["output"], now + first["sec"])] + [(z["output"], 0.0) for z in self.zones[1:]]
        out[first["output"]] = True
        reasons.append(f"육묘 관수 시작 ({self.count}회째): {why}")
        self.reason = why
        return out, reasons

    def stop(self, now: float) -> None:
        """비상 시 즉시 중단 (진행 중이던 관수는 취소)."""
        if self._queue:
            self._queue = []
            self.last_end = now
