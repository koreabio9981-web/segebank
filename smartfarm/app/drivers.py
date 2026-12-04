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
        if raw >= 0x8000:  # 부호 있는 16비트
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

    def write_outputs(self, outputs: dict[str, bool]) -> None:
        relays = self.m["relays"]
        for name, on in outputs.items():
            r = relays[name]
            self._call(self.client.write_coil, r["coil"], on, unit=r["unit"])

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
