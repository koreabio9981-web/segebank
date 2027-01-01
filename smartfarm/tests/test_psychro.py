import pytest

from app import psychro


def test_reference_point_25c_70pct():
    a = psychro.compute(25, 70)
    assert a.vpd == pytest.approx(0.950, abs=0.01)     # 습공기표 값 약 0.95 kPa
    assert a.hd == pytest.approx(6.9, abs=0.1)
    assert a.dew_point == pytest.approx(19.1, abs=0.2)
    assert a.enthalpy == pytest.approx(60.7, abs=1.0)  # 선도 값 약 61 kJ/kg


def test_saturated_air_has_zero_deficit():
    a = psychro.compute(20, 100)
    assert a.vpd == 0
    assert a.hd == 0
    assert a.dew_point == pytest.approx(20, abs=0.01)


@pytest.mark.parametrize("t,rh", [(25, 0), (25, 101), (80, 50)])
def test_out_of_range_rejected(t, rh):
    with pytest.raises(ValueError):
        psychro.compute(t, rh)
