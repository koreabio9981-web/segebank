"""현장 장비 입출력 드라이버.

- SimDriver   : 장비 없이 테스트하는 온실 시뮬레이션 모델
- ModbusDriver: RS485(RTU) 또는 TCP Modbus 센서·릴레이
드라이버만 바꾸면 제어 로직은 그대로 사용한다.
"""
from __future__ import annotations

import logging
import time

from .nutrient import NutrientReading

log = logging.getLogger(__name__)


class SimDriver:
    """온실 모델(greenhouse_sim)을 실시간으로 돌리는 가상 장비.
    sim_speed 배속으로 시간이 흐른다 (60 = 실제 1초에 1분 진행)."""

    def __init__(self, cfg: dict):
        from .greenhouse_sim import GreenhouseModel

        self.speed = float(cfg.get("sim_speed", 60.0))
        self.t0 = time.time()
        self.model = GreenhouseModel(start_ts=self.t0)

    def _advance(self) -> None:
        self.model.advance(self.t0 + (time.time() - self.t0) * self.speed)

    def read_climate(self) -> tuple[float, float] | None:
        self._advance()
        return self.model.climate()

    def read_nutrient(self) -> NutrientReading:
        self._advance()
        return self.model.nutrient()

    def read_weather(self) -> dict | None:
        return self.model.station(self.model.ts)

    def clock(self) -> float:
        """제어 타이머가 시뮬레이션 시간(배속)을 따르도록."""
        return self.t0 + (time.time() - self.t0) * self.speed

    def write_outputs(self, outputs: dict[str, bool]) -> None:
        self.model.set_outputs(outputs)

    def dose(self, a: float, b: float, acid: float, base: float, dilute: float = 0.0) -> None:
        self.model.dose(a, b, acid, base, dilute)


class ModbusDriver:
    """config.yaml 의 modbus 항목에 레지스터 지도(register map)를 적는다."""

    def __init__(self, cfg: dict):
        from pymodbus.client import ModbusSerialClient, ModbusTcpClient

        m = cfg["modbus"]
        self.m = m
        if m["mode"] == "rtu":
            self.client = ModbusSerialClient(port=m["port"], baudrate=m["baudrate"],
                                             parity=m.get("parity", "N"), stopbits=1,
                                             bytesize=8, timeout=1)
        else:
            self.client = ModbusTcpClient(m["host"], port=m.get("tcp_port", 502), timeout=2)
        self.client.connect()
        self._unmapped: set[str] = set()

    def _call(self, fn, *args, unit: int, **kw):
        # pymodbus 버전에 따라 장치 번호 인자 이름이 다름 (device_id / slave)
        for key in ("device_id", "slave"):
            try:
                return fn(*args, **{key: unit}, **kw)
            except TypeError:
                continue
        raise RuntimeError("지원하지 않는 pymodbus 버전")

    def _read_scaled(self, spec: dict) -> float | None:
        rr = self._call(self.client.read_holding_registers, spec["address"],
                        count=1, unit=spec["unit"])
        if rr.isError():
            log.warning("Modbus 읽기 실패: %s", spec)
            return None
        raw = rr.registers[0]
        if raw >= 0x8000 and spec.get("signed", True):  # 부호 있는 16비트 (누적 카운터는 signed: false)
            raw -= 0x10000
        return round(raw * spec.get("scale", 1.0), 4)

    def read_climate(self) -> tuple[float, float] | None:
        t = self._read_scaled(self.m["temp"])
        rh = self._read_scaled(self.m["rh"])
        if t is None or rh is None:
            return None
        return t, rh

    def read_nutrient(self) -> NutrientReading | None:
        keys = ("ec", "ph", "water_temp", "level_low_low", "level_low", "level_full")
        vals = {k: self._read_scaled(self.m[k]) for k in keys}
        if any(v is None for v in vals.values()):
            return None
        flow = self._read_scaled(self.m["flow"]) if "flow" in self.m else None
        # 플로트 스위치: 1 = 해당 수위에 물이 있음
        return NutrientReading(vals["ec"], vals["ph"], vals["water_temp"],
                               level_ok=vals["level_low_low"] > 0,
                               refill_needed=vals["level_low"] <= 0,
                               tank_full=vals["level_full"] > 0,
                               flow_lpm=flow)

    def read_weather(self) -> dict | None:
        """외부 기상대. 설정(modbus.weather)에 있는 항목만 읽는다.
        읽기 실패한 항목은 None 으로 넘겨 처리부(app/weather.py)가 '센서 이상'으로 판단한다.
        항목: wind(m/s), wind_dir(°, 불어오는 방향), rain(감우 1=비), rain_mm(우량 누적 카운터),
              solar(일사 W/m²), snow_cm(적설 cm), t_out(℃), rh_out(%)
        실내 광센서(modbus.light.par_in, µmol/m²/s)도 같이 읽어 par_in 으로 넘긴다.
        설정이 하나도 없으면 None → 날씨 조건 없이 온도·습도로만 창 제어."""
        specs = dict(self.m.get("weather") or {})
        specs.update(self.m.get("light") or {})
        for k in ("wind", "rain"):              # 예전 설정(최상위 wind·rain)도 지원
            if k in self.m and k not in specs:
                specs[k] = self.m[k]
        out = {}
        for k, spec in specs.items():
            try:
                out[k] = self._read_scaled(spec)
            except Exception as e:              # 한 센서 고장이 다른 센서 읽기를 막지 않게
                log.warning("기상 센서 %s 읽기 오류: %s", k, e)
                out[k] = None
        return out or None

    def write_outputs(self, outputs: dict[str, bool]) -> None:
        """릴레이 출력. 설정에 없는 장비는 건너뛰고, invert: true 면 신호를 반전한다.

        invert 는 b접점(NC)으로 배선한 장비용이다. 예: 순환펌프는 릴레이 NC 접점에 물려
        PC·통신·전원이 죽어 릴레이가 꺼져도 펌프가 계속 돌게 한다(페일세이프).
        이때 '펌프 정지' = 릴레이 코일 ON 이므로 신호를 뒤집어 보낸다.
        """
        relays = self.m["relays"]
        for name, on in outputs.items():
            r = relays.get(name)
            if r is None:
                if name not in self._unmapped:
                    self._unmapped.add(name)
                    log.warning("릴레이 맵에 없는 출력 '%s' → 무시", name)
                continue
            coil = (not on) if r.get("invert") else bool(on)
            self._call(self.client.write_coil, r["coil"], coil, unit=r["unit"])

    def dose(self, a: float, b: float, acid: float, base: float, dilute: float = 0.0) -> None:
        relays = self.m["relays"]
        for name, sec in (("pump_a", a), ("pump_b", b), ("pump_acid", acid),
                          ("pump_base", base), ("refill_valve", dilute)):
            if sec <= 0:
                continue
            r = relays[name]
            self._call(self.client.write_coil, r["coil"], True, unit=r["unit"])
            try:
                time.sleep(sec)
            finally:
                self._call(self.client.write_coil, r["coil"], False, unit=r["unit"])
