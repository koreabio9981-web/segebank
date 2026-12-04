"""실내 광센서·차광커튼, 육묘 관수, NFT 일사 연동 순환 시험."""
import copy

import yaml

from app import psychro
from app.controller import ClimateController
from app.irrigation import NurseryIrrigation
from app.nutrient import NutrientController, NutrientReading
from app.weather import WeatherStation

with open("config/config.yaml", encoding="utf-8") as f:
    CFG = yaml.safe_load(f)

KST9 = 0.0          # 시각 0 = 한국 09:00
HOUR = 3600.0


class Clock:
    def __init__(self, t=KST9):
        self.t = t

    def __call__(self):
        return self.t


def make():
    clk = Clock()
    return ClimateController(copy.deepcopy(CFG["climate"]), clk), clk


# ---------------------------------------------------------------- 광센서
def test_transmission_learned_and_dli_from_measured_par():
    clk = Clock()
    ws = WeatherStation(CFG["climate"]["weather"], clk)
    for _ in range(720):                              # 2시간, 실제 투과율 0.55
        clk.t += 10
        out = ws.update({"solar": 800, "par_in": 800 * 2.02 * 0.55})
    assert abs(out["transmission"] - 0.55) < 0.03     # 0.65 에서 시작해 학습
    assert out["ppfd_src"] == 1.0 and out["ppfd_in"] == round(800 * 2.02 * 0.55)
    assert 6.0 <= out["dli"] <= 6.6                   # 889 µmol × 7,200 s ≈ 6.4 mol


def test_par_sensor_failure_falls_back_to_estimate():
    ws = WeatherStation(CFG["climate"]["weather"], Clock())
    out = ws.update({"solar": 500, "par_in": None})
    assert "par_in" in out["faults"] and out["ppfd_src"] == 0.0
    assert out["ppfd_in"] == round(500 * 2.02 * 0.65)


def test_transmission_not_learned_while_shaded():
    clk = Clock()
    ws = WeatherStation(CFG["climate"]["weather"], clk)
    for _ in range(360):
        clk.t += 10
        out = ws.update({"solar": 800, "par_in": 400}, shade_pct=100)
    assert out["transmission"] == 0.65
    assert out["ppfd_open"] == round(800 * 2.02 * 0.65)   # 커튼 없을 때 광량은 일사로 판단


# ---------------------------------------------------------------- 차광커튼
def run_shade(c, clk, solar, sec, temp=24.0, t_true=0.62, extra=None):
    """실내 광센서 값이 커튼 위치에 따라 줄어드는 상황을 흉내 냄."""
    d, moves, prev = None, 0, (False, False)
    for _ in range(int(sec / 10)):
        clk.t += 10
        pos = c.shade.pos if c.shade else 0
        wx = {"solar": solar, "par_in": solar * 2.02 * t_true * (1 - 0.5 * pos / 100), **(extra or {})}
        d = c.step(psychro.compute(temp, 60), weather=wx)
        cur = (d.outputs["shade_deploy"], d.outputs["shade_retract"])
        assert not all(cur)
        if cur[0] and not prev[0]:
            moves += 1                                 # 펼침 시작 횟수 (처음 위치 맞춤용 걷음은 제외)
        prev = cur
    return d, moves


def test_shade_deploys_in_strong_light_without_hunting():
    c, clk = make()
    d, moves = run_shade(c, clk, 850, 2 * HOUR)        # 커튼 없을 때 실내 약 1,060 µmol
    assert d.positions["shade"] == 100
    assert moves == 1                                  # 커튼을 쳐서 실측 광량이 떨어져도 다시 걷지 않음
    d, _ = run_shade(c, clk, 250, HOUR)                # 약해지면 걷음
    assert d.positions["shade"] == 0


def test_shade_for_heat_and_retract_on_snow():
    c, clk = make()
    d, _ = run_shade(c, clk, 400, HOUR, temp=29.0)     # 빛은 보통이지만 고온
    assert d.positions["shade"] == 100
    d, _ = run_shade(c, clk, 400, HOUR, temp=29.0, extra={"rain": 1, "t_out": -1.0})
    assert d.positions["shade"] == 0 and any("강설" in r for r in d.reasons)


def test_shade_stays_open_in_weak_light():
    c, clk = make()
    d, moves = run_shade(c, clk, 300, HOUR)
    assert d.positions["shade"] == 0


# ---------------------------------------------------------------- 육묘 관수
def irr(**kw):
    cfg = copy.deepcopy(CFG["climate"]["irrigation"])
    cfg.update(kw)
    return NurseryIrrigation(cfg)


def drive(ir, t0, sec, solar, step=10):
    """→ 관수 시작 횟수, 출력 기록."""
    log, t = [], t0
    for _ in range(int(sec / step)):
        t += step
        out, _ = ir.step(t, solar)
        assert sum(out.values()) <= 1                  # 한 번에 한 구역만
        log.append(out)
    return log, t


def starts(log, name="irr_zone1"):
    return sum(1 for a, b in zip(log, log[1:]) if b[name] and not a[name])


def test_irrigation_zones_run_in_sequence():
    ir = irr()
    log, _ = drive(ir, KST9, 400, 0.0)                 # 오늘 첫 관수
    z1 = [i for i, o in enumerate(log) if o["irr_zone1"]]
    z2 = [i for i, o in enumerate(log) if o["irr_zone2"]]
    assert z1 and z2 and max(z1) < min(z2)             # 1구역 끝나고 2구역
    assert 8 <= len(z1) <= 10 and 8 <= len(z2) <= 10    # 각 90초


def test_irrigation_follows_solar_with_min_interval():
    sunny = irr()
    log, _ = drive(sunny, KST9, 4 * HOUR, 900.0)        # 900 W/m² → 150 J/cm² 마다 (약 28분)
    cloudy = irr()
    log2, _ = drive(cloudy, KST9, 4 * HOUR, 100.0)      # 흐림 → 시간 보완만
    n_sun, n_cloud = starts([{"irr_zone1": False}] + log), starts([{"irr_zone1": False}] + log2)
    assert n_sun >= 5                                   # 최소 간격 40분 → 4시간에 약 6회
    assert n_cloud == 2                                 # 첫 관수 + 3시간 뒤 보완 관수
    assert n_sun > n_cloud


def test_no_irrigation_at_night_and_daily_cap():
    ir = irr()
    log, _ = drive(ir, 12 * HOUR, 6 * HOUR, 0.0)        # 한국 21:00~03:00
    assert not any(o["irr_zone1"] or o["irr_zone2"] for o in log)
    ir = irr(min_interval_min=1, max_per_day=3)
    log, _ = drive(ir, KST9, 3 * HOUR, 1000.0)
    assert starts([{"irr_zone1": False}] + log) == 3


def test_irrigation_continues_when_climate_sensor_fails():
    c, clk = make()
    seen = False
    for _ in range(30):
        clk.t += 10
        d = c.step(None, weather={"solar": 0})
        seen |= d.outputs["irr_zone1"]
    assert seen and not d.outputs["heater"]            # 환경은 안전 상태, 관수는 동작


# ---------------------------------------------------------------- NFT 일사 연동 순환
def reading(flow=180.0):
    return NutrientReading(ec=1.4, ph=6.0, water_temp=19.0, level_ok=True, flow_lpm=flow)


def test_nft_solar_mode_continuous_by_day_interval_at_night():
    clk = Clock()
    n = NutrientController(copy.deepcopy(CFG["nutrient"]), clk)
    day = []
    for _ in range(360):
        clk.t += 10
        day.append(n.step(reading(), solar=500).states["circulation"])
    assert all(day)
    night, alarms = [], []
    for _ in range(720):                                # 2시간 밤
        clk.t += 10
        on = n.step(reading(), solar=0).states["circulation"]
        cmd = n.step(reading(flow=0.0 if not on else 180.0), solar=0)
        night.append(cmd.states["circulation"])
        alarms += cmd.alarms
    frac = sum(night) / len(night)
    assert 0.45 <= frac <= 0.55                         # 15분 순환 / 15분 정지
    assert night[0]                                     # 밤으로 바뀌면 순환부터
    assert not any("유량" in a for a in alarms)          # 정지 중 유량 0 은 알람 아님


def test_nft_solar_mode_without_solar_runs_continuously():
    clk = Clock()
    n = NutrientController(copy.deepcopy(CFG["nutrient"]), clk)
    for _ in range(400):
        clk.t += 10
        cmd = n.step(reading(), solar=None)
        assert cmd.states["circulation"]
