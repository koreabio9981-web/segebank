"""온실·NFT 양액 시뮬레이션 모델 (장비 없이 제어 동작을 확인하기 위한 간이 물리 모델).

반영 요소
- 외기: 하루 주기 온도·습도, 일사량. 홀수 날은 서늘한 날, 짝수 날은 더운 날
- 실내 온도: 일사 열 + 외기 열손실 + 환기 + 난방 + 냉방 + 포그 증발냉각
- 실내 습도(절대습도): 작물 증산 + 포그 가습 - 환기 - 냉방 제습, 결로 상한
- 양액: 작물 흡수(일사 비례)로 수위 감소·EC 상승·pH 상승, 원수 보충·원액 투입 반영
- 수온: 실내 온도 따라 변화 + 칠러/히터
- 천창·측창: 개폐 모터 출력에 따라 실제 개도가 움직이고, 개도에 비례해 환기량 증가
- 외부 기상대: 풍속·풍향·감우·우량(누적 카운터)·일사·적설·외기 온습도
- 날씨 이벤트: 지정 시간에 비(감우·우량), 강풍, 눈(적설)
- 차광커튼: 펼친 만큼 실내 광량·일사 열·증산 감소. 실내 광센서(PAR)는 실제 투과율 62 %로 계산
- 고장 이벤트: 지정 시간에 순환 유량 저하(배관 막힘)

계수는 500평(1,664 ㎡) 4연동 비닐온실·상추 7,200주·양액 3,000 L 정도를 가정해
제어 동작이 잘 보이도록 맞춘 값으로, 실제 온실 열수지 설계용이 아니다.
"""
from __future__ import annotations

import math
import random
from dataclasses import dataclass, field

from .nutrient import NutrientReading
from .psychro import sat_vapor_pressure


def ah_sat(t_c: float) -> float:
    """포화 절대습도 g/m³."""
    return 2165.0 * sat_vapor_pressure(t_c) / (t_c + 273.15)


@dataclass
class Weather:
    t_out: float
    rh_out: float
    solar: float  # W/m²
    wind: float = 1.0   # m/s
    rain: bool = False
    wind_dir: float = 270.0   # 불어오는 방향 °
    rain_rate: float = 0.0    # mm/h
    snow: bool = False        # 눈 오는 중


@dataclass
class GreenhouseModel:
    start_ts: float
    tz_offset_h: float = 9.0          # 한국 시간
    tank_l: float = 3000.0
    seed: int = 7
    fault_windows: list[tuple[float, float]] = field(default_factory=list)  # (시작 h, 끝 h) 시뮬 경과시간
    rain_windows: list[tuple[float, float]] = field(default_factory=list)
    gust_windows: list[tuple[float, float]] = field(default_factory=list)
    snow_windows: list[tuple[float, float]] = field(default_factory=list)
    area_m2: float = 1664.0           # 재배 면적 → 작물 흡수량 비례
    flow_lpm: float = 180.0           # 정상 순환 유량
    roof_travel_sec: float = 180.0    # 실제 창 이동 시간 (제어기 설정과 같게)
    side_travel_sec: float = 240.0
    shade_travel_sec: float = 240.0
    true_transmission: float = 0.62   # 실제 피복 투과율 (제어기는 0.65 로 시작해 학습)

    def __post_init__(self):
        self.rng = random.Random(self.seed)
        self.ts = self.start_ts
        w = self.weather(self.ts)
        self.t = w.t_out + 6
        self.ah = 0.8 * ah_sat(self.t)
        self.volume = self.tank_l * 0.75
        self.ec, self.ph, self.wt = 1.25, 6.1, 18.0
        self.out: dict[str, bool] = {}
        # 실제 개도 % (제어기는 모름 → 처음에 닫으며 맞춤)
        self.roof = self.side_a = self.side_b = 30.0
        self.shade = 0.0                  # 차광커튼 실제 펼침 %
        self.rain_mm = 1234.5             # 우량계 누적 카운터 (임의 시작값)
        self.snow_cm = 0.0

    # ---------------------------------------------------------------- 외기
    def weather(self, ts: float) -> Weather:
        h_local = ((ts / 3600) + self.tz_offset_h) % 24
        # 0 = 서늘한 날, 1 = 더운 날. 48시간 주기로 부드럽게 바뀜
        hot = 0.5 - 0.5 * math.cos(math.pi * (ts - self.start_ts) / 3600 / 24)
        mean, amp = 12.5 + 6.5 * hot, 7.5 + 1.5 * hot
        t_out = mean + amp * math.sin(2 * math.pi * (h_local - 9) / 24)
        rh_out = max(30.0, min(95.0, 70 - 25 * math.sin(2 * math.pi * (h_local - 9) / 24)))
        solar = max(0.0, math.sin(math.pi * (h_local - 6) / 12)) * (650 + 200 * hot)
        el = (ts - self.start_ts) / 3600
        wind = 1.5 + 2.5 * max(0.0, math.sin(2 * math.pi * (h_local - 9) / 24))
        # 밤에는 북서풍, 낮에는 남서풍 쪽으로 돈다
        wind_dir = (250 + 50 * math.cos(2 * math.pi * (h_local - 3) / 24)) % 360
        rain = any(a <= el < b for a, b in self.rain_windows)
        rate = 0.0
        if rain:
            solar *= 0.25
            rh_out = 95.0
            t_out -= 3.0
            rate = 8.0
        if any(a <= el < b for a, b in self.gust_windows):
            wind, wind_dir = 12.0, 315.0
        snow = any(a <= el < b for a, b in self.snow_windows)
        if snow:
            solar *= 0.15
            rh_out = 95.0
            t_out = min(t_out, -2.0)
            wind, wind_dir = 3.0, 330.0
        return Weather(t_out, rh_out, solar, wind, rain, wind_dir, rate, snow)

    def station(self, ts: float) -> dict:
        """외부 기상대가 보내는 원시 값 (실제 장비의 Modbus 읽기와 같은 모양)."""
        w = self.weather(ts)
        return {"wind": round(max(0.0, w.wind + self.rng.gauss(0, 0.2)), 1),
                "wind_dir": round((w.wind_dir + self.rng.gauss(0, 15)) % 360, 0),
                "rain": int(w.rain or w.snow),        # 감우기는 눈에도 젖음
                "rain_mm": round(self.rain_mm % 6553.6, 1),
                "solar": round(w.solar, 1), "snow_cm": round(self.snow_cm, 1),
                "t_out": round(w.t_out, 2), "rh_out": round(w.rh_out, 1),
                "par_in": round(max(0.0, w.solar * 2.02 * self.true_transmission * (1 - 0.5 * self.shade / 100)
                                    * (1 + self.rng.gauss(0, 0.02))), 0)}

    # ---------------------------------------------------------------- 진행
    def advance(self, to_ts: float, max_dt: float = 10.0) -> None:
        while self.ts < to_ts - 1e-6:
            dt = min(max_dt, to_ts - self.ts)
            self._step(dt)
            self.ts += dt

    def _step(self, dt: float) -> None:
        m = dt / 60.0  # 분 단위
        w = self.weather(self.ts)
        o = self.out
        s = w.solar

        # --- 창 실제 이동 ----------------------------------------------
        self.rain_mm += w.rain_rate * dt / 3600
        if w.snow:
            self.snow_cm += 3.0 * dt / 3600                       # 시간당 3 cm
        elif self.snow_cm > 0:
            melt = 0.5 + (2.0 if self.out.get("heater") else 0.0)  # 난방하면 지붕 눈이 빨리 녹음
            self.snow_cm = max(0.0, self.snow_cm - melt * dt / 3600)
        for name, travel in (("roof", self.roof_travel_sec), ("side_a", self.side_travel_sec),
                             ("side_b", self.side_travel_sec)):
            d = (1 if o.get(f"{name}_open") else 0) - (1 if o.get(f"{name}_close") else 0)
            pos = getattr(self, name) + d * dt / travel * 100
            setattr(self, name, max(0.0, min(100.0, pos)))

        d = (1 if o.get("shade_deploy") else 0) - (1 if o.get("shade_retract") else 0)
        self.shade = max(0.0, min(100.0, self.shade + d * dt / self.shade_travel_sec * 100))
        s = s * (1 - 0.35 * self.shade / 100)   # 차광막: 일사 열·증산 감소 (빛 50 % 중 열은 약 35 %)

        # --- 실내 온도 ------------------------------------------------
        leak = 0.012                       # 틈새 환기 (1/분)
        wind_f = 0.6 + 0.15 * min(w.wind, 6)   # 바람이 셀수록 자연환기 잘 됨
        vent = (leak + wind_f * (0.30 * self.roof + 0.11 * (self.side_a + self.side_b)) / 100
                + (0.15 if o.get("fan") else 0.0))
        dT = 0.00045 * s - 0.02 * (self.t - w.t_out) - vent * (self.t - w.t_out)
        if o.get("heater"):
            dT += 0.30
        if o.get("cooler"):
            dT -= 0.60
        if o.get("fog"):
            dT -= 0.15
        self.t += dT * m

        # --- 실내 습도 ------------------------------------------------
        ah_out = ah_sat(w.t_out) * w.rh_out / 100
        transp = 0.03 + 0.16 * s / 800    # 작물 증산 g/m³/분
        dAH = transp - vent * (self.ah - ah_out)
        if o.get("fog"):
            dAH += 1.2
        if o.get("cooler"):
            dAH -= 0.06
        self.ah = max(1.0, min(self.ah + dAH * m, 0.98 * ah_sat(self.t)))  # 결로 상한

        # --- 양액 -----------------------------------------------------
        uptake = (0.10 + 0.70 * s / 800) * self.area_m2 / 400 * m   # 흡수 L (400 ㎡ 기준 비례)
        mass = self.ec * self.volume
        mass -= 0.85 * self.ec * uptake                      # 비료는 물보다 덜 흡수 → EC 상승
        self.volume -= uptake
        if o.get("refill_valve"):
            q = 40.0 * m                                     # 원수 40 L/분
            self.volume += q
            mass += 0.2 * q                                  # 원수 EC 0.2
        self.volume = max(0.0, min(self.volume, self.tank_l))
        self.ec = mass / self.volume if self.volume > 1 else self.ec
        self.ph += 0.0012 * (uptake / max(m, 1e-9)) * m
        self.wt += (0.012 * (self.t - self.wt) + 0.0006 * s / 800) * m
        if o.get("chiller"):
            self.wt -= 0.08 * m
        if o.get("water_heater"):
            self.wt += 0.15 * m

    # ---------------------------------------------------------------- 입출력
    def set_outputs(self, outputs: dict[str, bool]) -> None:
        self.out.update(outputs)

    def dose(self, a: float, b: float, acid: float, base: float, dilute: float = 0.0) -> None:
        if self.volume <= 1:
            return
        # 원액 펌프 0.3 L/초(400 ㎡ 기준, 면적에 비례해 큰 펌프), 100배 원액
        k = self.area_m2 / 400
        mass = self.ec * self.volume + (a + b) * 0.3 * k * 100 * 1.3 / 2
        water = dilute * 40 / 60
        self.volume = min(self.tank_l, self.volume + (a + b) * 0.3 * k + water)
        mass += 0.2 * water
        self.ec = mass / self.volume
        self.ph += (base - acid) * 0.04 * k * 1000 / self.volume

    def elapsed_h(self) -> float:
        return (self.ts - self.start_ts) / 3600

    def climate(self) -> tuple[float, float]:
        rh = min(99.5, 100 * self.ah / ah_sat(self.t))
        return round(self.t + self.rng.gauss(0, 0.05), 2), round(rh + self.rng.gauss(0, 0.3), 1)

    def nutrient(self) -> NutrientReading:
        level = self.volume / self.tank_l
        flow = None
        if self.out.get("circulation"):
            fault = any(a <= self.elapsed_h() < b for a, b in self.fault_windows)
            flow = self.flow_lpm * (0.15 if fault else 1.0) + self.rng.gauss(0, self.flow_lpm * 0.02)
        return NutrientReading(
            ec=round(self.ec + self.rng.gauss(0, 0.005), 3),
            ph=round(self.ph + self.rng.gauss(0, 0.005), 2),
            water_temp=round(self.wt, 2),
            level_ok=level > 0.15,
            refill_needed=level < 0.6,
            tank_full=level > 0.95,
            flow_lpm=round(max(0.0, flow), 2) if flow is not None else 0.0,
        )

    def level_pct(self) -> float:
        return round(100 * self.volume / self.tank_l, 1)
