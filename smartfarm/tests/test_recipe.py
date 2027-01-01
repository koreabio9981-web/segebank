import pytest

from app.recipe import calculate

ENSHI = {"NO3": 16, "NH4": 1.33, "H2PO4": 1.33, "K": 8, "Ca": 4, "Mg": 2, "SO4": 2}
# 양이온 K6+Ca4+Mg2 = 음이온 NO3 4+H2PO4 1+SO4 7 = 12 meq/L
K2SO4_RECIPE = {"NO3": 4, "H2PO4": 1, "K": 6, "Ca": 2, "Mg": 1, "SO4": 3.5}
MICRO = {"Fe": 3, "B": 0.5, "Mn": 0.5, "Zn": 0.05, "Cu": 0.02, "Mo": 0.01}


def test_enshi_matches_published_fertilizer_weights():
    r = calculate(ENSHI, MICRO)
    g = r.g_per_1000l
    # 엔시 처방 공개값 (g/1,000 L)
    assert g["KNO3"] == pytest.approx(809, abs=2)
    assert g["Ca(NO3)2·4H2O"] == pytest.approx(945, abs=2)
    assert g["NH4H2PO4"] == pytest.approx(153, abs=1)
    assert g["MgSO4·7H2O"] == pytest.approx(493, abs=1)
    assert g["H3BO3 (붕산)"] == pytest.approx(2.86, abs=0.02)
    assert all(abs(v) < 0.01 for v in r.diff.values())
    assert r.cation_meq == pytest.approx(r.anion_meq, abs=0.05)
    assert not r.warnings


def test_stock_tanks_separate_calcium_from_phosphate_and_sulfate():
    r = calculate(ENSHI, MICRO, stock_factor=100, tank_l=200)
    assert "Ca(NO3)2·4H2O" in r.stock["A"]
    assert "NH4H2PO4" not in r.stock["A"] and "MgSO4·7H2O" not in r.stock["A"]
    # 945 g/1000L × 100배 × 200 L = 18.9 kg
    assert r.stock["A"]["Ca(NO3)2·4H2O"] == pytest.approx(18.89, abs=0.05)
    assert r.stock["A"]["KNO3"] == pytest.approx(r.stock["B"]["KNO3"])


def test_potassium_without_nitrate_uses_potassium_sulfate():
    r = calculate(K2SO4_RECIPE)
    assert r.fert_mmol["K2SO4"] == pytest.approx(2.5)
    assert not r.warnings


def test_unbalanced_recipe_warns():
    r = calculate({"NO3": 20, "H2PO4": 1, "K": 2, "Ca": 1, "Mg": 1, "SO4": 1})
    assert any("NO3" in w for w in r.warnings)


def test_high_concentration_warns_solubility():
    # 황산칼륨은 용해도가 낮아(약 111 g/L) 고배율 원액에서 먼저 한계에 닿음
    assert not any("용해도" in w for w in calculate(K2SO4_RECIPE, stock_factor=100).warnings)
    r = calculate(K2SO4_RECIPE, stock_factor=300)
    assert any("K2SO4" in w and "용해도" in w for w in r.warnings)


def test_negative_rejected():
    with pytest.raises(ValueError):
        calculate({**ENSHI, "K": -1})
