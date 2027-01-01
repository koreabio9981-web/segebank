"""외부 기상대 값 처리: 풍속·풍향·감우·우량·일사(광량)·적설·외기 온습도.

기상대가 보내는 '원시 값'을 제어에 쓸 수 있는 값으로 바꾼다.
- 범위 검사: 말이 안 되는 값(통신 잡음·센서 고장)은 버리고 '센서 이상'으로 표시
- 풍향: 바람이 '불어오는' 방향(0 = 북, 90 = 동). 10분 벡터 평균 (359°와 1°의 평균이 0°가 되도록)
- 우량: 전도형(tipping bucket) 누적 카운터 → 10분 강우 강도 mm/h, 오늘 누적 mm
         카운터가 최대값에서 0으로 넘어가도(rollover) 계산되게 처리
- 비: 감우기(접점) 또는 최근 rain_hold_sec 안에 우량이 늘었으면 '비'
- 적설: 적설계 깊이 cm. 강설 판단 = 적설이 늘고 있음 또는 (비 감지 + 외기 ≤ snow_temp_c)
         적설계는 반응이 느리므로 '영하 근처에서 젖음 감지'를 같이 쓴다
- 광량: 실내 광센서(PAR, µmol/m²/s)가 있으면 실측값으로 실내 누적광량(DLI, mol/m²/일)을 계산하고,
         차광커튼이 걷혀 있을 때 '실내 광량 ÷ 외부 일사'로 피복 투과율을 학습한다.
         광센서가 없거나 고장이면 외부 일사 × 투과율로 추정. 일사 적산(J/cm², 관수용)도 계산
- 센서 이상 시 안전 쪽: 풍속 이상 → '바람 셈'으로, 감우 이상 → '비'로 본다
"""
from __future__ import annotations

import math
import time
from collections import deque

# 값 범위 (이 밖이면 센서 이상)
RANGES = {
    "wind": (0.0, 60.0), "wind_dir": (0.0, 360.0), "solar": (0.0, 1500.0),
    "snow_cm": (0.0, 300.0), "t_out": (-40.0, 60.0), "rh_out": (0.0, 100.0),
    "rain_mm": (0.0, 1e7), "par_in": (0.0, 3000.0),
}
NAMES = {"wind": "풍속", "wind_dir": "풍향", "rain": "감우", "rain_mm": "우량", "solar": "일사",
         "snow_cm": "적설", "t_out": "외기온도", "rh_out": "외기습도",
         "par_in": "실내 광센서"}
DIRS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"]


def angle_diff(a: float, b: float) -> float:
    """두 방위각 차이 0~180°."""
    d = abs(a - b) % 360
    return 360 - d if d > 180 else d


def dir_name(deg: float) -> str:
    return DIRS[int((deg + 22.5) % 360 // 45)]


class WeatherStation:
    def __init__(self, cfg: dict | None = None, clock=time.time):
        c = cfg or {}
        self.cfg = c
        self.clock = clock
        self.dir_avg_sec = c.get("dir_avg_sec", 600)
        self.rain_window_sec = c.get("rain_window_sec", 600)
        self.rain_hold_sec = c.get("rain_hold_sec", 600)
        self.counter_max = c.get("rain_counter_max_mm", 6553.5)   # 16비트 카운터 × 0.1 mm
        self.snow_temp_c = c.get("snow_temp_c", 1.0)
        self.snow_rise_cm = c.get("snow_rise_cm", 0.5)            # 이만큼 늘면 강설
        self.snow_window_sec = c.get("snow_window_sec", 1800)
        self.par_per_w = c.get("par_per_w", 2.02)                 # 일사 1 W/m² ≈ 2.02 µmol/m²/s (근사)
        self.transmission = c.get("transmission", 0.65)           # 피복 투과율 (비닐·구조물 그림자)
        self._dir: deque[tuple[float, float, float]] = deque()   # (시각, sin, cos)
        self._rain: deque[tuple[float, float]] = deque()          # (시각, 누적 mm 보정값)
        self._snow: deque[tuple[float, float]] = deque()
        self._rain_total = 0.0
        self._rain_last_raw: float | None = None
        self._rain_wet_at = -1e18
        self._day: int | None = None
        self._day_rain0 = 0.0
        self.dli = 0.0
        self.solar_day = 0.0                                       # 오늘 일사 적산 J/cm²
        self.trans = self.transmission                             # 학습된 투과율
        self.shade_factor = c.get("shade_factor", 0.5)            # 차광막 차광률 (50 % 망)
        self._t_last: float | None = None

    def _local_day(self, now: float) -> int:
        return int((now / 3600 + self.cfg.get("tz_offset_h", 9)) // 24)

    def update(self, raw: dict | None, shade_pct: float = 0.0) -> dict | None:
        """raw: {"wind": m/s, "wind_dir": °, "rain": 0/1, "rain_mm": 누적, "solar": W/m²,
        "snow_cm": cm, "t_out": ℃, "rh_out": %, "par_in": 실내 µmol/m²/s}.
        값이 None 이면 읽기 실패. 키가 없으면 미설치. shade_pct: 지금 차광커튼 펼침 %."""
        if raw is None:
            return None
        now = self.clock()
        out: dict = {}
        faults: list[str] = []
        for k, (lo, hi) in RANGES.items():
            if k not in raw:
                continue
            v = raw[k]
            if v is None or not (lo <= v <= hi):
                faults.append(k)
            else:
                out[k] = float(v)
        if "wind_dir" in out:
            out["wind_dir"] %= 360.0

        # 하루 바뀜 → 누적 초기화
        day = self._local_day(now)
        if self._day != day:
            self._day, self._day_rain0, self.dli, self.solar_day = day, self._rain_total, 0.0, 0.0
        dt = 0.0 if self._t_last is None else max(0.0, min(now - self._t_last, 600.0))
        self._t_last = now

        # 풍향 10분 벡터 평균 (풍속 가중)
        if "wind_dir" in out:
            r = math.radians(out["wind_dir"])
            w = max(out.get("wind", 1.0), 0.1)
            self._dir.append((now, w * math.sin(r), w * math.cos(r)))
        while self._dir and self._dir[0][0] < now - self.dir_avg_sec:
            self._dir.popleft()
        if self._dir:
            s = sum(x[1] for x in self._dir)
            c = sum(x[2] for x in self._dir)
            out["wind_dir_avg"] = round(math.degrees(math.atan2(s, c)) % 360, 0)

        # 우량: 누적 카운터 증가분 (rollover 처리, 카운터 리셋·이상 증가는 무시)
        if "rain_mm" in out:
            v = out.pop("rain_mm")
            if self._rain_last_raw is not None:
                inc = v - self._rain_last_raw
                if inc < 0:
                    inc += self.counter_max
                if 0 <= inc < 50:          # 10초에 50 mm 이상은 고장으로 봄
                    self._rain_total += inc
                    if inc > 0:
                        self._rain_wet_at = now
            self._rain_last_raw = v
            self._rain.append((now, self._rain_total))
        while len(self._rain) > 1 and self._rain[1][0] <= now - self.rain_window_sec:
            self._rain.popleft()
        if len(self._rain) > 1:
            t0, r0 = self._rain[0]
            span = max(now - t0, 60.0)
            out["rain_rate"] = round((self._rain_total - r0) / span * 3600, 1)
            out["rain_day"] = round(self._rain_total - self._day_rain0, 1)

        # 비 판단: 감우기 접점(읽기 실패 = 비) 또는 최근 우량 증가
        rain = None
        if "rain" in raw:
            rain = True if raw["rain"] is None else bool(raw["rain"])
            if raw["rain"] is None:
                faults.append("rain")
        if "rain_rate" in out or self._rain_last_raw is not None:
            recent = now - self._rain_wet_at < self.rain_hold_sec
            rain = bool(rain) or recent
        if rain is not None:
            out["rain"] = rain

        # 적설·강설
        if "snow_cm" in out:
            self._snow.append((now, out["snow_cm"]))
        while len(self._snow) > 1 and self._snow[1][0] <= now - self.snow_window_sec:
            self._snow.popleft()
        rising = len(self._snow) > 1 and self._snow[-1][1] - self._snow[0][1] >= self.snow_rise_cm
        cold_wet = bool(out.get("rain")) and out.get("t_out", 99.0) <= self.snow_temp_c
        out["snowing"] = bool(rising or cold_wet)

        # 광량: 일사 적산(관수용), 투과율 학습, 실내 DLI 누적
        cover = 1.0 - self.shade_factor * max(0.0, min(shade_pct, 100.0)) / 100   # 차광막 통과 비율
        if "solar" in out:
            self.solar_day += out["solar"] * dt / 1e4
            out["solar_day"] = round(self.solar_day, 1)
        if "par_in" in out and "solar" in out and out["solar"] >= 200 and shade_pct <= 5:
            t = out["par_in"] / (out["solar"] * self.par_per_w)
            if 0.2 <= t <= 0.95:                           # 그림자·센서 오염 등 이상값은 학습 안 함
                self.trans += (t - self.trans) * min(1.0, dt / 3600)   # 약 1시간 평균
        ppfd = None
        if "par_in" in out:
            ppfd = out["par_in"]
            out["ppfd_src"] = 1.0                          # 1 = 실측, 0 = 추정
        elif "solar" in out:
            ppfd = out["solar"] * self.par_per_w * self.trans * cover
            out["ppfd_src"] = 0.0
        if ppfd is not None:
            out["ppfd_in"] = round(ppfd, 0)
            self.dli += ppfd * dt / 1e6
            out["dli"] = round(self.dli, 2)
            # 차광이 없을 때의 실내 광량 (차광 판단용 — 커튼을 쳐도 값이 떨어지지 않아 들썩임 방지)
            if "solar" in out:
                out["ppfd_open"] = round(out["solar"] * self.par_per_w * self.trans, 0)
            else:
                out["ppfd_open"] = round(ppfd / cover, 0)
            out["transmission"] = round(self.trans, 3)

        # 풍속 고장 → 안전 쪽(바람 셈)으로 판단하도록 표시
        out["faults"] = faults
        return out
