"""양액 조성 계산.

목표 이온 농도(다량원소 mmol/L, 미량원소 mg/L)를 입력하면
- 원수 1,000 L당 비료 무게(g)
- A/B 원액 탱크(배율·용량)별 비료 무게(kg)
- 목표와 실제 이온 차이, 이온 균형, 예상 EC
를 계산한다.

계산 순서(순차 배분법)
1. NH4H2PO4 로 NH4·H2PO4 를 함께 채움
2. 남은 H2PO4 → KH2PO4
3. Ca → Ca(NO3)2·4H2O
4. Mg → MgSO4·7H2O
5. 남은 NH4 → NH4NO3
6. 남은 K·NO3 → KNO3
7. 남은 K → K2SO4
8. 남은 NO3 → Mg 가 남지 않으므로 HNO3 등 별도 보정 필요(경고)
"""
from __future__ import annotations

from dataclasses import dataclass, field

# 분자량 g/mol
MW = {
    "Ca(NO3)2·4H2O": 236.15,
    "KNO3": 101.10,
    "NH4NO3": 80.04,
    "NH4H2PO4": 115.03,
    "KH2PO4": 136.09,
    "MgSO4·7H2O": 246.48,
    "K2SO4": 174.26,
}
# 미량원소 비료: (비료명, 원소 함량 비율)
MICRO = {
    "Fe": ("Fe-EDTA (Fe 13%)", 0.13),
    "B": ("H3BO3 (붕산)", 10.81 / 61.83),
    "Mn": ("MnSO4·H2O", 54.94 / 169.02),
    "Zn": ("ZnSO4·7H2O", 65.38 / 287.56),
    "Cu": ("CuSO4·5H2O", 63.55 / 249.69),
    "Mo": ("Na2MoO4·2H2O", 95.95 / 241.95),
}
# A탱크(칼슘 계열)와 B탱크(인산·황산 계열)를 나누는 이유:
# 같은 통에 고농도로 섞으면 인산칼슘·황산칼슘 침전이 생김
TANK = {
    "Ca(NO3)2·4H2O": "A", "NH4NO3": "A", "Fe-EDTA (Fe 13%)": "A",
    "NH4H2PO4": "B", "KH2PO4": "B", "MgSO4·7H2O": "B", "K2SO4": "B",
    "H3BO3 (붕산)": "B", "MnSO4·H2O": "B", "ZnSO4·7H2O": "B",
    "CuSO4·5H2O": "B", "Na2MoO4·2H2O": "B",
}
MACRO_KEYS = ("NO3", "NH4", "H2PO4", "K", "Ca", "Mg", "SO4")
CHARGE = {"NO3": -1, "NH4": 1, "H2PO4": -1, "K": 1, "Ca": 2, "Mg": 2, "SO4": -2}


@dataclass
class RecipeResult:
    fert_mmol: dict[str, float]              # 비료별 mmol/L
    g_per_1000l: dict[str, float]            # 원수 1,000 L당 g
    stock: dict[str, dict[str, float]]       # {"A": {비료: kg}, "B": {...}}
    achieved: dict[str, float]               # 실제 이온 mmol/L
    diff: dict[str, float]                   # 실제 - 목표
    cation_meq: float
    anion_meq: float
    ec_estimate: float
    warnings: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return self.__dict__.copy()


def calculate(macro: dict[str, float], micro: dict[str, float] | None = None,
              stock_factor: float = 100, tank_l: float = 200,
              water_ec: float = 0.2) -> RecipeResult:
    t = {k: float(macro.get(k, 0) or 0) for k in MACRO_KEYS}
    if any(v < 0 for v in t.values()):
        raise ValueError("이온 농도는 0 이상이어야 합니다")
    if stock_factor <= 0 or tank_l <= 0:
        raise ValueError("원액 배율과 탱크 용량은 0보다 커야 합니다")

    left = dict(t)
    f: dict[str, float] = {}
    warnings: list[str] = []

    def use(name: float, amount: float, **ions: float) -> None:
        if amount <= 1e-9:
            return
        f[name] = f.get(name, 0) + amount
        for ion, n in ions.items():
            left[ion] -= n * amount

    use("NH4H2PO4", min(left["NH4"], left["H2PO4"]), NH4=1, H2PO4=1)
    use("KH2PO4", min(left["H2PO4"], left["K"]), K=1, H2PO4=1)
    use("Ca(NO3)2·4H2O", min(left["Ca"], left["NO3"] / 2), Ca=1, NO3=2)
    use("MgSO4·7H2O", min(left["Mg"], left["SO4"]), Mg=1, SO4=1)
    use("NH4NO3", min(left["NH4"], left["NO3"]), NH4=1, NO3=1)
    use("KNO3", min(left["K"], left["NO3"]), K=1, NO3=1)
    use("K2SO4", min(left["K"] / 2, left["SO4"]), K=2, SO4=1)

    for ion, v in left.items():
        if abs(v) > 0.05:
            kind = "부족" if v > 0 else "초과"
            warnings.append(f"{ion} {abs(v):.2f} mmol/L {kind} — 이 비료 조합으로 맞출 수 없음")

    achieved = {k: round(t[k] - left[k], 3) for k in MACRO_KEYS}
    diff = {k: round(achieved[k] - t[k], 3) for k in MACRO_KEYS}

    g = {name: round(mmol * MW[name], 1) for name, mmol in f.items()}
    for el, ppm in (micro or {}).items():
        if el in MICRO and ppm:
            name, frac = MICRO[el]
            g[name] = round(float(ppm) / frac, 3)

    stock: dict[str, dict[str, float]] = {"A": {}, "B": {}}
    scale = stock_factor * tank_l / 1000 / 1000  # g/1000L → kg/탱크
    for name, grams in g.items():
        if name == "KNO3":  # 질산칼륨은 양쪽에 반씩 (용해도 분산)
            stock["A"][name] = round(grams * scale / 2, 3)
            stock["B"][name] = round(grams * scale / 2, 3)
        else:
            stock[TANK[name]][name] = round(grams * scale, 3)

    cat = sum(achieved[k] * CHARGE[k] for k in MACRO_KEYS if CHARGE[k] > 0)
    an = -sum(achieved[k] * CHARGE[k] for k in MACRO_KEYS if CHARGE[k] < 0)
    if cat and abs(cat - an) / cat > 0.1:
        warnings.append(f"이온 균형 차이 큼 (양이온 {cat:.2f} / 음이온 {an:.2f} meq/L) — 처방 확인")
    # 경험식: EC(dS/m) ≈ 양이온 meq/L ÷ 10 + 원수 EC  (실측 보정 필요)
    ec = round(cat / 10 + water_ec, 2)

    # 원액 용해도 점검 (20℃ 대략값 g/L — 제품마다 다름)
    solubility = {"KNO3": 316, "Ca(NO3)2·4H2O": 1290, "MgSO4·7H2O": 710,
                  "KH2PO4": 220, "NH4H2PO4": 370, "K2SO4": 111, "NH4NO3": 1500}
    for tank, items in stock.items():
        for name, kg in items.items():
            if name in solubility and kg * 1000 / tank_l > solubility[name] * 0.8:
                warnings.append(f"{tank}탱크 {name} 농도가 용해도에 가까움 — 배율을 낮추거나 탱크를 키우세요")

    return RecipeResult({k: round(v, 3) for k, v in f.items()}, g, stock,
                        achieved, diff, round(cat, 2), round(an, 2), ec, warnings)
