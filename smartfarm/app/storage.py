"""시계열 저장 (InfluxDB 2.x). 설정이 없으면 로그만 남긴다."""
from __future__ import annotations

import logging
import os

log = logging.getLogger(__name__)


class Storage:
    def __init__(self, batch_size: int = 0):
        """batch_size > 0 이면 모아서 한 번에 저장 (시뮬레이션 고속 기록용)."""
        url = os.getenv("INFLUX_URL")
        self.enabled = bool(url)
        self.batch_size = batch_size
        self._buf: list = []
        if not self.enabled:
            log.info("INFLUX_URL 없음 → 저장 생략(로그만 출력)")
            return
        from influxdb_client import InfluxDBClient
        from influxdb_client.client.write_api import SYNCHRONOUS

        self.bucket = os.getenv("INFLUX_BUCKET", "smartfarm")
        self.org = os.getenv("INFLUX_ORG", "farm")
        self.client = InfluxDBClient(url=url, token=os.environ["INFLUX_TOKEN"], org=self.org,
                                     timeout=60_000)
        self.write_api = self.client.write_api(write_options=SYNCHRONOUS)

    def write(self, measurement: str, fields: dict, tags: dict | None = None,
              ts: float | None = None) -> None:
        """ts: 유닉스 시간(초). 없으면 현재 시각."""
        if not self.enabled:
            return
        from influxdb_client import Point, WritePrecision

        p = Point(measurement)
        for k, v in (tags or {}).items():
            p = p.tag(k, v)
        for k, v in fields.items():
            p = p.field(k, float(v) if isinstance(v, (int, float, bool)) else str(v))
        if ts is not None:
            p = p.time(int(ts * 1000), WritePrecision.MS)
        if self.batch_size:
            self._buf.append(p)
            if len(self._buf) >= self.batch_size:
                self.flush()
            return
        self._send([p])

    def flush(self) -> None:
        if self.enabled and self._buf:
            buf, self._buf = self._buf, []
            self._send(buf)

    def _send(self, points: list) -> None:
        try:
            self.write_api.write(bucket=self.bucket, record=points)
        except Exception as e:  # 저장 실패가 제어를 멈추면 안 됨
            log.error("InfluxDB 저장 실패: %s", e)
