"""습공기(모리에르) 선도 계산 모듈.

온도(℃)와 상대습도(%)만으로 선도에서 읽는 지표를 계산한다.
- 포화수증기압: Tetens 식 (0~50℃ 범위 오차 약 0.1% 이내)
- 절대습도/포차(HD): 이상기체 근사
- 엔탈피/혼합비: ASHRAE 습공기 식
"""
from __future__ import annotations

import math
from dataclasses import dataclass, asdict

_A, _B = 17.27, 237.3


@dataclass(frozen=True)
class AirState:
    temp: float          # 건구온도 ℃
    rh: float            # 상대습도 %
    vpd: float           # 수증기압차 kPa
    hd: float            # 포차 g/m³
    dew_point: float     # 이슬점 ℃
    abs_humidity: float  # 절대습도 g/m³
    humidity_ratio: float  # 혼합비 g/kg(건공기)
    enthalpy: float      # 엔탈피 kJ/kg(건공기)

    def as_dict(self) -> dict:
        return asdict(self)


def sat_vapor_pressure(t_c: float) -> float:
    """포화수증기압 (kPa)."""
    return 0.6108 * math.exp(_A * t_c / (t_c + _B))


def compute(t_c: float, rh: float, pressure_kpa: float = 101.325) -> AirState:
    if not (-30.0 <= t_c <= 70.0):
        raise ValueError(f"온도 범위 이탈: {t_c}")
    if not (0.0 < rh <= 100.0):
        raise ValueError(f"습도 범위 이탈: {rh}")

    es = sat_vapor_pressure(t_c)
    ea = es * rh / 100.0
    t_k = t_c + 273.15

    ah_sat = 2165.0 * es / t_k          # g/m³
    ah = ah_sat * rh / 100.0
    g = math.log(rh / 100.0) + _A * t_c / (_B + t_c)
    dew = _B * g / (_A - g)
    w = 0.622 * ea / (pressure_kpa - ea)  # kg/kg
    h = 1.006 * t_c + w * (2501.0 + 1.86 * t_c)

    return AirState(
        temp=round(t_c, 2),
        rh=round(rh, 1),
        vpd=round(es - ea, 3),
        hd=round(ah_sat - ah, 2),
        dew_point=round(dew, 2),
        abs_humidity=round(ah, 2),
        humidity_ratio=round(w * 1000.0, 2),
        enthalpy=round(h, 2),
    )
