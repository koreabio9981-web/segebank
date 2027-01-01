import copy

import yaml

from app.nutrient import NutrientController, NutrientReading

with open("config/config.yaml", encoding="utf-8") as f:
    CFG = yaml.safe_load(f)["nutrient"]
T, EC, PH = 20.0, CFG["ec_target"], CFG["ph_target"]


class Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t


def ok(ec=EC, ph=PH, wt=T, **kw):
    kw.setdefault("flow_lpm", 6.0)
    return NutrientReading(ec, ph, wt, kw.pop("level_ok", True), **kw)


def make(cfg=None, clock=None):
    return NutrientController(copy.deepcopy(cfg or CFG), clock or Clock())


# ---- 순환 ----
def test_circulation_runs_continuously_in_normal_state():
    cmd = make().step(ok())
    assert cmd.states["circulation"] is True
    assert not cmd.alarms


def test_low_low_level_stops_pump_and_is_critical():
    cmd = make().step(ok(level_ok=False))
    assert cmd.states["circulation"] is False
    assert cmd.critical and cmd.pump_a == 0


def test_no_flow_after_grace_is_critical():
    clk = Clock()
    n = make(clock=clk)
    assert not n.step(ok(flow_lpm=0.0)).critical  # 기동 직후 유예
    clk.t = CFG["nft"]["flow_grace_sec"] + 1
    cmd = n.step(ok(flow_lpm=0.0))
    assert cmd.critical and any("유량" in a for a in cmd.alarms)


def test_sensor_loss_keeps_circulation_on():
    cmd = make().step(None)
    assert cmd.states["circulation"] is True and cmd.critical


def test_interval_mode_pauses_pump():
    cfg = copy.deepcopy(CFG)
    cfg["nft"].update(circulation_mode="interval", interval_on_min=15, interval_off_min=15)
    clk = Clock()
    n = make(cfg, clk)
    assert n.step(ok()).states["circulation"] is True
    clk.t = 20 * 60
    cmd = n.step(ok(ec=EC - 1))
    assert cmd.states["circulation"] is False and cmd.pump_a == 0  # 정지 중엔 투입 안 함


# ---- 보충 ----
def test_refill_opens_valve_then_waits_to_mix():
    clk = Clock()
    n = make(clock=clk)
    cmd = n.step(ok(ec=EC - 0.5, refill_needed=True))
    assert cmd.states["refill_valve"] is True and cmd.pump_a == 0
    clk.t = 50
    cmd = n.step(ok(ec=EC - 0.5))  # 저수위는 벗어났지만 만수위 전 → 계속 보충
    assert cmd.states["refill_valve"] is True
    clk.t = 100
    cmd = n.step(ok(ec=EC - 0.5, tank_full=True))
    assert cmd.states["refill_valve"] is False and cmd.pump_a == 0  # 교반 대기
    clk.t = 100 + CFG["mix_wait_sec"]
    assert n.step(ok(ec=EC - 0.5)).pump_a > 0


def test_refill_timeout_locks_valve():
    clk = Clock()
    n = make(clock=clk)
    n.step(ok(refill_needed=True))
    clk.t = CFG["nft"]["refill_max_sec"] + 1
    cmd = n.step(ok(refill_needed=True))
    assert cmd.states["refill_valve"] is False and cmd.critical
    clk.t += 10
    assert n.step(ok(refill_needed=True)).states["refill_valve"] is False  # 잠금 유지


# ---- 수온 ----
def test_hot_water_turns_chiller_on_and_alarms():
    cmd = make().step(ok(wt=26.0))
    assert cmd.states["chiller"] and not cmd.states["water_heater"]
    assert any("고수온" in a for a in cmd.alarms)


def test_cold_water_turns_heater_on():
    cmd = make().step(ok(wt=15.0))
    assert cmd.states["water_heater"] and not cmd.states["chiller"]


# ---- EC·pH ----
def test_low_ec_doses_ab():
    cmd = make().step(ok(ec=EC - 0.3))
    assert cmd.pump_a > 0 and cmd.pump_b > 0


def test_high_ec_dilutes_unless_tank_full():
    assert make().step(ok(ec=EC + 0.3)).dilute > 0
    cmd = make().step(ok(ec=EC + 0.3, tank_full=True))
    assert cmd.dilute == 0 and any("만수위" in a for a in cmd.alarms)


def test_high_ph_doses_acid():
    cmd = make().step(ok(ph=PH + 0.5))
    assert cmd.pump_acid > 0 and cmd.pump_a == 0


def test_dose_limit_per_hour():
    clk = Clock()
    n = make(clock=clk)
    for i in range(CFG["max_doses_per_hour"]):
        clk.t = i * (CFG["mix_wait_sec"] + 1)
        assert n.step(ok(ec=EC - 0.5)).pump_a > 0
    clk.t += CFG["mix_wait_sec"] + 1
    cmd = n.step(ok(ec=EC - 0.5))
    assert cmd.pump_a == 0 and any("최대" in a for a in cmd.alarms)


def test_refill_stops_at_low_float_when_until_full_disabled():
    cfg = copy.deepcopy(CFG)
    cfg["nft"]["refill_until_full"] = False
    n = make(cfg)
    n.step(ok(refill_needed=True))
    assert n.step(ok()).states["refill_valve"] is False
