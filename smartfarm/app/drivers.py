"""현장 장비 입출력 드라이버.

- SimDriver   : 장비 없이 테스트하는 간이 온실 모델
- ModbusDriver: RS485(RTU) 또는 TCP Modbus 센서·릴레이
드라이버만 바꾸면 제어 로직은 그대로 사용한다.
"""
from __future__ import annotations

import logging
import math
import random
import time

from .nutrient import NutrientReading

log = logging.getLogger(__name__)


class SimDriver:
    """구동기 상태에 반응하는 단순 온실 모델 (실제 열수지가 아님, 동작 확인용)."""

    def __init__(self, cfg: dict):
        self.t, self.rh = 22.0, 65.0
        self.ec, self.ph = 1.2, 6.4
        self.level, self.water_temp = 0.8, 21.0
        self.out = {"fan": False, "cooler": False, "heater": False, "fog": False}
        self.t0 = time.time()
        self.speed = cfg.get("sim_speed", 60.0)  # 1초 = 시뮬레이션 60초

    def read_climate(self) -> tuple[float, float] | None:
        hours = (time.time() - self.t0) * self.speed / 3600
        outside = 18 + 10 * math.sin((hours - 9) / 24 * 2 * math.pi)
        dt = 0.05 * (outside - self.t) + 0.3 * max(0, math.sin((hours - 6) / 24 * 2 * math.pi))
        if self.out["heater"]:
            dt += 0.4
        if self.out["cooler"]:
            dt -= 0.5
        if self.out["fan"]:
            dt += 0.15 * (outside - self.t)
            self.rh += 0.1 * (60 - self.rh)
        if self.out["fog"]:
            self.rh += 2.0
            dt -= 0.1
        self.rh -= 1.2 * dt                     # 온도 오르면 상대습도 하강
        self.t += dt + random.gauss(0, 0.05)
        self.rh = min(99.0, max(20.0, self.rh + random.gauss(0, 0.3)))
        return round(self.t, 2), round(self.rh, 1)

    def read_nutrient(self) -> NutrientReading:
        # 탱크 모델: 작물이 물을 흡수 → 수위↓, 비료 흡수 → EC↓, pH 서서히 상승
        self.level -= 0.004
        if self.out.get("refill_valve"):
            self.level += 0.05
            self.ec -= 0.03                          # 원수 유입으로 희석
        self.ec = max(0.3, self.ec - 0.003 + random.gauss(0, 0.003))
        self.ph = min(8.0, self.ph + 0.005 + random.gauss(0, 0.003))
        wt = self.water_temp + (-0.05 if self.out.get("chiller") else 0) \
            + (0.05 if self.out.get("water_heater") else 0) + 0.01
        self.water_temp = wt
        self.level = min(1.0, max(0.0, self.level))
        flow = 6.0 + random.gauss(0, 0.2) if self.out.get("circulation") else 0.0
        return NutrientReading(round(self.ec, 2), round(self.ph, 2), round(self.water_temp, 1),
                               level_ok=self.level > 0.15, refill_needed=self.level < 0.6,
                               tank_full=self.level > 0.95, flow_lpm=round(flow, 2))

    def write_outputs(self, outputs: dict[str, bool]) -> None:
        self.out.update(outputs)

    def dose(self, a: float, b: float, acid: float, base: float, dilute: float = 0.0) -> None:
        self.ec += 0.05 * (a + b) / 2 - 0.04 * dilute
        self.level += 0.01 * dilute
        self.ph -= 0.08 * acid
        self.ph += 0.08 * base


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
