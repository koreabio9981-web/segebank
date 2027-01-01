"""외부 기상대(풍속·풍향·감우·우량·일사·적설) 처리와 제어 연동 시험."""
import copy

import yaml

from app import psychro
from app.controller import ClimateController
from app.drivers import ModbusDriver
from app.weather import WeatherStation

with open("config/config.yaml", encoding="utf-8") as f:
    CFG = yaml.safe_load(f)


class Clock:
    def __init__(self, t=0.0):
        self.t = t

    def __call__(self):
        return self.t


def station(t=0.0):
    clk = Clock(t)
    return WeatherStation(CFG["climate"]["weather"], clk), clk


def run(c, clk, air, sec, weather, step=5):
    d = None
    for _ in range(int(sec / step)):
        clk.t += step
        d = c.step(air, weather=weather() if callable(weather) else weather)
    return d


def make():
    clk = Clock()
    return ClimateController(copy.deepcopy(CFG["climate"]), clk), clk


# ---------------------------------------------------------------- 값 처리
def test_wind_direction_vector_average_across_north():
    ws, clk = station()
    for i in range(20):
        clk.t += 10
        out = ws.update({"wind": 5, "wind_dir": 350 if i % 2 else 10})
    assert out["wind_dir_avg"] in (0.0, 360.0)    # 산술 평균이면 180(남풍)으로 틀림


def test_rain_counter_rate_and_rollover():
    ws, clk = station()
    v = 6550.0
    for _ in range(61):                             # 10분 동안 10초마다 0.2 mm → 72 mm/h
        out = ws.update({"rain_mm": round(v % 6553.6, 1)})
        clk.t += 10
        v += 0.2
    assert 65 <= out["rain_rate"] <= 80             # 카운터가 6553.6 → 0 으로 넘어가도 계산
    assert out["rain"] is True                      # 감우기 없이 우량만으로 비 판단
    assert not out["faults"]


def test_rain_detector_read_failure_counts_as_rain():
    ws, _ = station()
    out = ws.update({"rain": None, "wind": 3})
    assert out["rain"] is True and "rain" in out["faults"]


def test_out_of_range_value_is_fault():
    ws, _ = station()
    out = ws.update({"wind": 250.0, "solar": 400})
    assert "wind" not in out and "wind" in out["faults"] and out["solar"] == 400


def test_snow_detected_from_cold_wet_or_rising_depth():
    ws, clk = station()
    assert ws.update({"rain": 1, "t_out": -1.0})["snowing"]       # 영하 근처 젖음 = 눈
    assert not ws.update({"rain": 1, "t_out": 5.0})["snowing"]    # 영상이면 비
    ws, clk = station()
    for i in range(10):
        clk.t += 120
        out = ws.update({"snow_cm": 2.0 + 0.1 * i, "t_out": 3.0})
    assert out["snowing"]                                         # 적설이 늘고 있음


def test_dli_accumulates_and_resets_at_local_midnight():
    # 한국 시각 정오에서 시작 (UTC 03:00)
    ws, clk = station(3 * 3600.0)
    for _ in range(360):                       # 1시간, 일사 500 W/m²
        clk.t += 10
        out = ws.update({"solar": 500})
    # 500 × 2.02 × 0.65 µmol/m²/s × 3600 s ≈ 2.36 mol/m²
    assert 2.2 <= out["dli"] <= 2.5
    clk.t = 15 * 3600.0 + 10                   # 다음 날 0시 (KST)
    assert ws.update({"solar": 0})["dli"] == 0


# ---------------------------------------------------------------- 제어 연동
def test_windward_side_closes_leeward_stays_open():
    c, clk = make()
    hot = psychro.compute(27, 55)
    run(c, clk, hot, 1800, None)
    d = run(c, clk, hot, 900, {"wind": 7.5, "wind_dir": 0})   # 북풍 7.5 m/s
    v = CFG["climate"]["vents"]
    assert d.positions["side_a"] <= v["wind_side_max"] + 5    # 북측창(바람 받음) 제한
    assert d.positions["side_b"] >= 90                        # 남측창은 열어 환기 유지
    assert d.positions["roof"] <= v["wind_roof_max_lee"] + 5  # 천창은 남향 → 북풍은 등지는 바람
    assert d.positions["roof"] > v["wind_roof_max"]


def test_wind_into_roof_opening_limits_roof_more():
    c, clk = make()
    hot = psychro.compute(27, 55)
    run(c, clk, hot, 1800, None)
    d = run(c, clk, hot, 900, {"wind": 7.5, "wind_dir": 180})  # 남풍 → 천창 열린 쪽으로 들이침
    v = CFG["climate"]["vents"]
    assert d.positions["roof"] <= v["wind_roof_max"] + 5
    assert d.positions["side_b"] <= v["wind_side_max"] + 5 and d.positions["side_a"] >= 90


def test_wind_sensor_fault_limits_roof_and_alarms():
    c, clk = make()
    hot = psychro.compute(27, 55)
    run(c, clk, hot, 1800, None)
    d = run(c, clk, hot, 900, {"wind": None, "rain": 0})
    assert d.positions["roof"] <= CFG["climate"]["vents"]["wind_roof_max"] + 5
    assert any(a.startswith("기상센서 이상") and "풍속" in a for a in d.alarms)


def test_snow_closes_vents_heats_and_alarms():
    c, clk = make()
    air = psychro.compute(14.5, 70)        # 평소면 난방 꺼짐(heat_off 14) 온도
    d = run(c, clk, air, 600, {"rain": 1, "t_out": -2.0, "snow_cm": 16.0, "wind": 2, "wind_dir": 330})
    assert d.outputs["heater"]                                   # 융설 난방
    assert all(p == 0 for p in d.positions.values())
    assert any(a.startswith("적설 한계") for a in d.alarms)
    assert d.weather["snowing"]


def test_fog_blocked_without_sunlight():
    dry = psychro.compute(24, 35)          # 건조 (HD 높음)
    c, clk = make()
    d = run(c, clk, dry, 120, {"solar": 0})
    assert not d.outputs["fog"] and any("일사 부족" in r for r in d.reasons)
    c, clk = make()
    fog_on = False
    for _ in range(24):
        clk.t += 5
        fog_on |= c.step(dry, weather={"solar": 600}).outputs["fog"]
    assert fog_on


# ---------------------------------------------------------------- Modbus 읽기
class FakeRR:
    def __init__(self, v):
        self.v = v

    def isError(self):
        return self.v is None

    @property
    def registers(self):
        return [self.v]


class FakeClient:
    def __init__(self, regs):
        self.regs = regs

    def read_holding_registers(self, address, count, device_id):
        return FakeRR(self.regs.get((device_id, address)))


def test_modbus_weather_map_and_failed_sensor():
    d = ModbusDriver.__new__(ModbusDriver)
    d.m = {"weather": CFG["modbus"]["weather"]}
    # 풍속 7.5, 풍향 270, 감우 0, 우량 카운터 60000(=6000.0 mm, 부호 없음), 일사 읽기 실패, 적설 3.2
    d.client = FakeClient({(5, 0): 75, (5, 1): 270, (5, 2): 0, (5, 3): 60000, (5, 5): 32,
                           (5, 6): 0xFFEC, (5, 7): 805})
    raw = d.read_weather()
    assert raw["wind"] == 7.5 and raw["wind_dir"] == 270 and raw["rain"] == 0
    assert raw["rain_mm"] == 6000.0          # signed: false → 음수로 읽지 않음
    assert raw["t_out"] == -2.0              # 부호 있는 값
    assert raw["solar"] is None              # 실패 → 처리부에서 센서 이상
