"""영농일지: 사람이 입력하는 작업 기록 + 제어 시스템이 자동으로 채우는 하루 요약.

GAP(농산물우수관리) 인증 때 확인하는 기록을 담는다.
- 정식·수확·출하 (수확 로트 번호로 출하까지 추적)
- 농약 살포: 약제명·성분·대상 병해충·희석배수·살포량·면적·살포자·보호구,
             안전사용기준(수확 전 사용 일수, 최대 사용 횟수), 작물 등록 약제 여부
- 비료·양액 원료 사용: 제품명·사용량·제조번호(로트)
- 위생 점검: 손 씻기·작업복·화장실·용수·도구·작업자 건강
- 작업·관찰: 청소·소독·정비, 생육·병해충 관찰

자동 점검 (경고로 저장 — 실제 있었던 일을 기록하는 것이 일지의 목적이므로 저장은 막지 않는다)
- 수확일이 '농약 살포일 + 수확 전 사용 일수' 보다 빠르면 → 안전사용기준 위반 경고
- 같은 작기(마지막 정식 이후)에 같은 약제를 최대 사용 횟수보다 많이 쓰면 → 경고
- 작물 등록 약제가 아니라고 표시하면 → 경고

자동 기록: InfluxDB 에서 그날(한국 시각 0~24시)의 환경·양액·장비·관수·알람을 요약한다.
지난 날짜의 요약은 한 번 계산하면 저장해 두고 다시 계산하지 않는다.
"""
from __future__ import annotations

import csv
import io
import json
import os
import sqlite3
import threading
import time
from contextlib import contextmanager
from datetime import date as Date
from datetime import datetime, timedelta, timezone
from typing import Literal

from pydantic import BaseModel, Field, model_validator

KST = timezone(timedelta(hours=9))

KINDS = {
    "planting": "정식", "harvest": "수확", "shipping": "출하", "pesticide": "농약 살포",
    "fertilizer": "비료·양액 원료", "work": "작업", "hygiene": "위생 점검", "observation": "관찰",
    "water_test": "용수 검사", "training": "교육",
}
WATER_SOURCES = ["지하수", "상수도", "하천·저수지", "빗물", "기타"]
WATER_USES = ["양액·관수", "세척", "음용·손 씻기", "농약 희석", "기타"]
WATER_TEST_MONTHS = 6            # 용수 검사 주기 기본값 (개월)
WATER_TEST_ITEMS = "수질검사"     # 검사 항목 기본값
TRAINING_INTERVAL_DAYS = 365      # 작업자 교육 주기 (인증기관 기준 확인 필요)
DUE_SOON_DAYS = 30                # 검사·교육 예정일 이만큼 전부터 알림


# ---------------------------------------------------------------- 입력 모델
class Entry(BaseModel):
    date: Date
    zone: str = Field("zone1", pattern=r"^[A-Za-z0-9_-]{1,30}$")
    kind: Literal["planting", "harvest", "shipping", "pesticide", "fertilizer", "work", "hygiene",
                  "observation", "water_test", "training"]
    worker: str = Field("", max_length=30)          # 작업자 (농약은 살포자)
    crop: str = Field("", max_length=50)
    memo: str = Field("", max_length=1000)
    # 정식
    variety: str = Field("", max_length=50)
    plants: int | None = Field(None, ge=0, le=10_000_000)
    seedling_source: str = Field("", max_length=100)   # 묘 구입처·자가 육묘
    # 수확·출하
    qty_kg: float | None = Field(None, ge=0, le=1_000_000)
    lot: str = Field("", max_length=40)              # 수확 로트 번호 (비우면 자동)
    destination: str = Field("", max_length=100)     # 출하처
    # 농약
    product: str = Field("", max_length=100)         # 상표명 (비료도 같이 사용)
    ingredient: str = Field("", max_length=100)      # 성분명
    target: str = Field("", max_length=100)          # 대상 병해충 (관찰도 같이 사용)
    dilution: float | None = Field(None, gt=0, le=100_000)   # 희석배수
    water_l: float | None = Field(None, ge=0, le=100_000)    # 살포 물량 L
    area_m2: float | None = Field(None, ge=0, le=1_000_000)
    phi_days: int | None = Field(None, ge=0, le=365)   # 안전사용기준: 수확 ○일 전까지 사용
    max_uses: int | None = Field(None, ge=1, le=50)    # 안전사용기준: 최대 ○회
    registered: bool = True                           # 해당 작물 등록 약제
    spray_time: str = Field("", pattern=r"^$|^([01]\d|2[0-3]):[0-5]\d$")   # 살포 시각 HH:MM (재출입 경고용)
    reentry_hours: float | None = Field(None, ge=0, le=720)  # 재출입 제한 시간 (비우면 설정 기본값)
    protective: bool = True                           # 보호구 착용
    # 비료·양액 원료
    amount_kg: float | None = Field(None, ge=0, le=100_000)
    # 작업
    work_type: str = Field("", max_length=30)
    # 위생 점검
    hand_wash: bool | None = None
    clothing: bool | None = None
    toilet: bool | None = None
    water_ok: bool | None = None
    tools_clean: bool | None = None
    health_ok: bool | None = None
    # 관찰
    severity: Literal["", "없음", "약", "중", "심"] = ""
    # 용수 검사 (worker = 채수자)
    water_source: str = Field("", max_length=30)     # 수원: 지하수·상수도 등
    water_use: str = Field("", max_length=30)        # 용도: 양액·관수, 세척 등
    sample_point: str = Field("", max_length=50)     # 채수 지점
    test_org: str = Field("", max_length=100)        # 검사기관
    report_no: str = Field("", max_length=50)        # 성적서 번호
    test_items: str = Field("", max_length=300)      # 검사 항목 (성적서 기준)
    result: Literal["", "적합", "부적합"] = ""
    interval_months: int | None = Field(None, ge=1, le=60)   # 다음 검사까지 개월 (비우면 WATER_TEST_MONTHS)
    # 교육
    topic: str = Field("", max_length=100)           # 주제
    instructor: str = Field("", max_length=100)      # 강사·교육기관
    hours: float | None = Field(None, gt=0, le=100)
    attendees: str = Field("", max_length=1000)      # 참석자 (쉼표·줄바꿈 구분)

    @model_validator(mode="after")
    def _check(self):
        need = {
            "planting": ["crop"], "harvest": ["crop", "qty_kg"], "shipping": ["qty_kg", "destination"],
            "pesticide": ["product", "target", "dilution", "water_l", "phi_days", "worker"],
            "fertilizer": ["product", "amount_kg"], "work": ["work_type"],
            "observation": ["target"],
            "water_test": ["water_source", "test_org", "result"], "training": ["topic", "attendees"],
        }.get(self.kind, [])
        miss = [k for k in need if getattr(self, k) in (None, "")]
        if miss:
            names = {"crop": "작물", "qty_kg": "수량(kg)", "destination": "출하처", "product": "제품명",
                     "target": "대상", "dilution": "희석배수", "water_l": "살포 물량", "phi_days": "수확 전 사용 일수",
                     "worker": "작업자(살포자)", "amount_kg": "사용량", "work_type": "작업 종류",
                     "water_source": "수원", "test_org": "검사기관", "result": "검사 결과", "topic": "교육 주제",
                     "attendees": "참석자"}
            raise ValueError(f"{KINDS[self.kind]}: " + ", ".join(names[k] for k in miss) + " 을(를) 입력하세요")
        return self


def pesticide_amount(e: dict) -> float | None:
    """약량 = 물량 × 1,000 ÷ 희석배수 (mL 또는 g)."""
    if e.get("water_l") and e.get("dilution"):
        return round(e["water_l"] * 1000 / e["dilution"], 1)
    return None


def add_months(day: str, months: int) -> str:
    d = Date.fromisoformat(day)
    y, m = divmod(d.month - 1 + months, 12)
    y, m = d.year + y, m + 1
    last = (Date(y + m // 12, m % 12 + 1, 1) - timedelta(days=1)).day
    return Date(y, m, min(d.day, last)).isoformat()


def next_water_test(e: dict) -> str | None:
    if e.get("kind") == "water_test":
        return add_months(e["date"], e.get("interval_months") or WATER_TEST_MONTHS)
    return None


def attendee_list(e: dict) -> list[str]:
    import re
    return [x.strip() for x in re.split(r"[,\n、]", e.get("attendees") or "") if x.strip()]


def safe_harvest_date(e: dict) -> str | None:
    if e.get("kind") == "pesticide" and e.get("phi_days") is not None:
        return (Date.fromisoformat(e["date"]) + timedelta(days=e["phi_days"])).isoformat()
    return None


# ---------------------------------------------------------------- 저장소
class JournalStore:
    def __init__(self, path: str):
        self.path = path
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        self._lock = threading.Lock()
        with self._conn() as c:
            c.execute("CREATE TABLE IF NOT EXISTS journal (id INTEGER PRIMARY KEY AUTOINCREMENT, "
                      "date TEXT NOT NULL, zone TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL, "
                      "created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP)")
            c.execute("CREATE INDEX IF NOT EXISTS journal_date ON journal(zone, date)")
            c.execute("CREATE TABLE IF NOT EXISTS journal_daily (date TEXT NOT NULL, zone TEXT NOT NULL, "
                      "data TEXT NOT NULL, PRIMARY KEY (date, zone))")
            c.execute("CREATE TABLE IF NOT EXISTS farm_info (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT)")

    @contextmanager
    def _conn(self):
        with self._lock:
            c = sqlite3.connect(self.path, timeout=10)
            c.row_factory = sqlite3.Row
            try:
                yield c
                c.commit()
            finally:
                c.close()

    @staticmethod
    def _row(r) -> dict:
        d = {"id": r["id"], **json.loads(r["data"]), "created_at": r["created_at"],
             "updated_at": r["updated_at"]}
        d["kind_name"] = KINDS[d["kind"]]
        if d["kind"] == "pesticide":
            d["amount"] = pesticide_amount(d)
            d["safe_harvest_date"] = safe_harvest_date(d)
        elif d["kind"] == "water_test":
            d["next_due"] = next_water_test(d)
        elif d["kind"] == "training":
            d["attendee_list"] = attendee_list(d)
            d["attendee_count"] = len(d["attendee_list"])
        return d

    def list(self, zone: str | None = None, start: str | None = None, end: str | None = None,
             kind: str | None = None) -> list[dict]:
        q, args = "SELECT * FROM journal WHERE 1=1", []
        for cond, v in (("zone=?", zone), ("date>=?", start), ("date<=?", end), ("kind=?", kind)):
            if v:
                q += f" AND {cond}"
                args.append(v)
        with self._conn() as c:
            rows = c.execute(q + " ORDER BY date, id", args).fetchall()
        return [self._row(r) for r in rows]

    def get(self, item_id: int) -> dict | None:
        with self._conn() as c:
            r = c.execute("SELECT * FROM journal WHERE id=?", (item_id,)).fetchone()
        return self._row(r) if r else None

    def _prepare(self, data: dict, item_id: int | None = None) -> dict:
        e = Entry(**data).model_dump(mode="json")
        if e["kind"] == "water_test" and not e["test_items"]:
            e["test_items"] = WATER_TEST_ITEMS
        if e["kind"] == "harvest" and not e["lot"]:
            n = sum(1 for x in self.list(e["zone"], e["date"], e["date"], "harvest") if x["id"] != item_id)
            e["lot"] = f"{e['date'].replace('-', '')}-{e['zone']}-{n + 1}"
        e["warnings"] = self.check(e, item_id)
        return e

    def create(self, data: dict) -> dict:
        e = self._prepare(data)
        with self._conn() as c:
            cur = c.execute("INSERT INTO journal(date, zone, kind, data) VALUES (?,?,?,?)",
                            (e["date"], e["zone"], e["kind"], json.dumps(e, ensure_ascii=False)))
            new_id = cur.lastrowid
        return self.get(new_id)

    def update(self, item_id: int, data: dict) -> dict | None:
        e = self._prepare(data, item_id)
        with self._conn() as c:
            n = c.execute("UPDATE journal SET date=?, zone=?, kind=?, data=?, updated_at=CURRENT_TIMESTAMP "
                          "WHERE id=?", (e["date"], e["zone"], e["kind"], json.dumps(e, ensure_ascii=False),
                                         item_id)).rowcount
        return self.get(item_id) if n else None

    def delete(self, item_id: int) -> bool:
        with self._conn() as c:
            return c.execute("DELETE FROM journal WHERE id=?", (item_id,)).rowcount > 0

    # ------------------------------------------------------------ GAP 점검
    def check(self, e: dict, item_id: int | None = None) -> list[str]:
        w: list[str] = []
        others = [x for x in self.list(e["zone"]) if x["id"] != item_id]
        if e["kind"] == "harvest":
            for p in others:
                if p["kind"] != "pesticide" or p["date"] > e["date"]:
                    continue
                if p.get("crop") and e.get("crop") and p["crop"] != e["crop"]:
                    continue
                ok = p["safe_harvest_date"]
                if ok and e["date"] < ok:
                    w.append(f"안전사용기준 위반: {p['product']}({p['date']} 살포, 수확 {p['phi_days']}일 전까지) "
                             f"→ {ok} 부터 수확 가능")
        if e["kind"] == "pesticide":
            if not e["registered"]:
                w.append(f"{e['product']}: 해당 작물 등록 약제가 아님 — 사용 금지 대상인지 확인")
            if not e["protective"]:
                w.append("살포 시 보호구 미착용")
            plant = max((x["date"] for x in others if x["kind"] == "planting" and x["date"] <= e["date"]),
                        default="0000-00-00")
            uses = 1 + sum(1 for x in others if x["kind"] == "pesticide" and x["product"] == e["product"]
                           and plant <= x["date"] <= e["date"])
            if e.get("max_uses") and uses > e["max_uses"]:
                w.append(f"{e['product']}: 이번 작기 {uses}회째 사용 — 최대 {e['max_uses']}회 초과")
        if e["kind"] == "hygiene":
            bad = [n for k, n in (("hand_wash", "손 씻기"), ("clothing", "작업복·위생모"), ("toilet", "화장실 청결"),
                                  ("water_ok", "용수 상태"), ("tools_clean", "도구·용기 세척"),
                                  ("health_ok", "작업자 건강")) if e.get(k) is False]
            if bad:
                w.append("위생 점검 미흡: " + ", ".join(bad))
        if e["kind"] == "water_test" and e.get("result") == "부적합":
            w.append(f"용수 검사 부적합({e.get('water_source')}, {e.get('water_use') or '용도 미기재'}) — 사용 중지·원인 조치 후 재검사")
        if e["kind"] == "shipping" and e.get("lot"):
            lots = {x["lot"] for x in others if x["kind"] == "harvest"}
            if e["lot"] not in lots:
                w.append(f"출하 로트 {e['lot']} 에 해당하는 수확 기록이 없음")
        return w

    def harvest_restrictions(self, zone: str, on: str) -> list[dict]:
        """on 날짜에 아직 수확하면 안 되는 농약 기록 (수확 가능일이 남은 것)."""
        return [{"product": p["product"], "date": p["date"], "crop": p.get("crop", ""),
                 "phi_days": p["phi_days"], "safe_harvest_date": p["safe_harvest_date"]}
                for p in self.list(zone, kind="pesticide")
                if p["date"] <= on < (p["safe_harvest_date"] or "")]

    def reminders(self, zone: str, on: str) -> list[dict]:
        """용수 검사·작업자 교육 예정·경과 알림. level: overdue(지남·없음·부적합) / soon(곧)."""
        out: list[dict] = []
        soon = (Date.fromisoformat(on) + timedelta(days=DUE_SOON_DAYS)).isoformat()
        tests = [x for x in self.list(zone, end=on, kind="water_test")]
        by_src: dict[str, dict] = {}
        for t in tests:                                  # 수원·용도별 가장 최근 검사
            by_src[(t.get("water_source"), t.get("water_use"))] = t
        if not tests:
            out.append({"level": "overdue", "text": "용수 검사 기록이 없습니다 — 사용하는 수원의 검사 성적서를 등록하세요"})
        for (src, use), t in by_src.items():
            name = f"{src}" + (f"({use})" if use else "")
            if t.get("result") == "부적합":
                out.append({"level": "overdue", "text": f"용수 {name}: 최근 검사({t['date']}) 부적합 — 조치 후 재검사 필요"})
            elif t["next_due"] < on:
                out.append({"level": "overdue", "text": f"용수 {name}: 검사 예정일 {t['next_due']} 지남"})
            elif t["next_due"] <= soon:
                out.append({"level": "soon", "text": f"용수 {name}: 검사 예정일 {t['next_due']}"})
        tr = self.list(zone, end=on, kind="training")
        if not tr:
            out.append({"level": "overdue", "text": "작업자 교육 기록이 없습니다"})
        else:
            due = (Date.fromisoformat(tr[-1]["date"]) + timedelta(days=TRAINING_INTERVAL_DAYS)).isoformat()
            if due < on:
                out.append({"level": "overdue", "text": f"작업자 교육: 마지막 교육 {tr[-1]['date']}, 1년 지남"})
            elif due <= soon:
                out.append({"level": "soon", "text": f"작업자 교육: {due} 까지 교육 필요"})
        return out

    # ------------------------------------------------------------ 농장 정보 (양식 머리글)
    def get_farm(self) -> dict:
        with self._conn() as c:
            r = c.execute("SELECT data FROM farm_info WHERE id=1").fetchone()
        return json.loads(r["data"]) if r else {}

    def put_farm(self, data: dict) -> dict:
        from .journal_forms import FARM_FIELDS
        clean = {k: str(data.get(k) or "")[:200] for k, _ in FARM_FIELDS}
        with self._conn() as c:
            c.execute("INSERT OR REPLACE INTO farm_info(id, data) VALUES (1, ?)", (json.dumps(clean, ensure_ascii=False),))
        return clean

    # ------------------------------------------------------------ 자동 요약 저장
    def get_daily(self, day: str, zone: str) -> dict | None:
        with self._conn() as c:
            r = c.execute("SELECT data FROM journal_daily WHERE date=? AND zone=?", (day, zone)).fetchone()
        return json.loads(r["data"]) if r else None

    def put_daily(self, day: str, zone: str, data: dict) -> None:
        with self._conn() as c:
            c.execute("INSERT OR REPLACE INTO journal_daily(date, zone, data) VALUES (?,?,?)",
                      (day, zone, json.dumps(data, ensure_ascii=False)))


# ---------------------------------------------------------------- 자동 기록 (InfluxDB)
SERIES = {   # 측정 → (필드, 5분 집계 함수)
    "climate": (["temp", "rh", "hd"], "mean"),
    "weather": (["t_out", "solar_day", "dli", "rain_day", "snow_cm", "wind"], "mean"),
    "nutrient": (["ec", "ph", "water_temp", "flow_lpm"], "mean"),
    "actuator": (["heater", "cooler", "fan", "fog", "circulation", "irr_zone1", "irr_zone2"], "mean"),
    "vent": (["shade", "roof"], "mean"),             # 추정 개도 % (모터 동작 시간이 아니라 위치)
    "dosing": (["a", "b", "acid", "base", "dilute"], "sum"),
}
ON_HOURS = {"heater": "난방", "cooler": "냉방", "fan": "배기팬", "fog": "포그", "circulation": "NFT 순환"}


def presence_nodes() -> list[tuple[str, str]]:
    """사람 감지 노드 (이름, 표시 이름) — 제어 설정 파일(config.yaml 의 presence)에서 읽음. 없으면 []."""
    path = os.getenv("SMARTFARM_CONFIG", "config/config.yaml")
    try:
        import yaml
        with open(path, encoding="utf-8") as f:
            p = (yaml.safe_load(f) or {}).get("presence") or {}
    except (OSError, ValueError):
        return []
    if not p.get("enabled"):
        return []
    return [(n["name"], n.get("label") or n["name"]) for n in p.get("nodes") or []]


def day_range(day: str) -> tuple[datetime, datetime]:
    d = Date.fromisoformat(day)
    start = datetime(d.year, d.month, d.day, tzinfo=KST)
    return start, start + timedelta(days=1)


class InfluxReader:
    """InfluxDB 에서 하루치 5분 집계 값을 읽는다."""

    def __init__(self):
        from influxdb_client import InfluxDBClient
        self.bucket = os.getenv("INFLUX_BUCKET", "smartfarm")
        self.client = InfluxDBClient(url=os.environ["INFLUX_URL"], token=os.environ["INFLUX_TOKEN"],
                                     org=os.getenv("INFLUX_ORG", "farm"), timeout=30_000)

    def series(self, start: datetime, stop: datetime, zone: str, meas: str, fields: list[str],
               fn: str) -> dict[str, list[float]]:
        f = " or ".join(f'r._field == "{x}"' for x in fields)
        q = (f'from(bucket: "{self.bucket}") |> range(start: {start.isoformat()}, stop: {stop.isoformat()})'
             f' |> filter(fn: (r) => r._measurement == "{meas}" and r.zone == "{zone}" and ({f}))'
             f' |> aggregateWindow(every: 5m, fn: {fn}, createEmpty: false)')
        out: dict[str, list[float]] = {}
        for table in self.client.query_api().query(q):
            for rec in table.records:
                out.setdefault(rec.get_field(), []).append(float(rec.get_value()))
        return out

    def alarms(self, start: datetime, stop: datetime, zone: str) -> dict[str, int]:
        q = (f'from(bucket: "{self.bucket}") |> range(start: {start.isoformat()}, stop: {stop.isoformat()})'
             f' |> filter(fn: (r) => r._measurement == "alarm" and r.zone == "{zone}")'
             f' |> group(columns: ["level"]) |> count()')
        out = {}
        for table in self.client.query_api().query(q):
            for rec in table.records:
                out[rec.values.get("level", "warning")] = int(rec.get_value())
        return out


def rising_edges(xs: list[float]) -> int:
    return sum(1 for a, b in zip([0.0] + xs, xs) if b > 0 and a == 0)


def summarize(reader, day: str, zone: str, nodes: list[tuple[str, str]] | None = None) -> dict:
    """하루 자동 요약. reader 는 series()·alarms() 를 가진 객체 (시험에서는 가짜).
    nodes: 사람 감지 노드 [(이름, 표시 이름)] — 없으면 설정 파일에서 읽음."""
    start, stop = day_range(day)
    data = {m: reader.series(start, stop, zone, m, fs, fn) for m, (fs, fn) in SERIES.items()}
    nodes = presence_nodes() if nodes is None else nodes
    pres = reader.series(start, stop, zone, "presence", [f"{n}_present" for n, _ in nodes], "mean") if nodes else {}

    def st(m, f, nd=1):
        xs = data[m].get(f) or []
        if not xs:
            return None
        return {"min": round(min(xs), nd), "max": round(max(xs), nd), "mean": round(sum(xs) / len(xs), nd)}

    act = data["actuator"]
    hours = {name: round(sum(act[k]) * 5 / 60, 1) for k, name in ON_HOURS.items() if act.get(k)}
    irr = {k: rising_edges(act.get(k, [])) for k in ("irr_zone1", "irr_zone2")}
    irr_min = {k: round(sum(act.get(k, [])) * 5, 0) for k in ("irr_zone1", "irr_zone2")}
    w = data["weather"]
    last = {k: round(max(w[k]), 1) for k in ("solar_day", "dli", "rain_day", "snow_cm", "wind") if w.get(k)}
    dose = {k: round(sum(v), 0) for k, v in data["dosing"].items()}
    out = {
        "date": day, "zone": zone,
        "temp": st("climate", "temp"), "rh": st("climate", "rh", 0), "hd": st("climate", "hd"),
        "t_out": st("weather", "t_out"),
        "ec": st("nutrient", "ec", 2), "ph": st("nutrient", "ph", 2),
        "water_temp": st("nutrient", "water_temp"), "flow_min": (st("nutrient", "flow_lpm") or {}).get("min"),
        "solar_j_cm2": last.get("solar_day"), "dli": last.get("dli"), "rain_mm": last.get("rain_day"),
        "snow_cm": last.get("snow_cm"), "wind_max": last.get("wind"),
        "on_hours": hours,
        "irrigation_count": irr, "irrigation_min": irr_min,
        # 차광: 커튼이 절반 이상 펼쳐져 있던 시간. 천창: 하루 평균 개도 %
        "shade_hours": round(sum(1 for x in data["vent"]["shade"] if x >= 50) * 5 / 60, 1)
        if data["vent"].get("shade") else None,
        "roof_mean": st("vent", "roof", 0),
        "dosing_sec": dose,
        # 사람 감지 노드별 체류 시간(분): 5분 칸의 '사람 있음' 비율 합
        "presence_min": {label: round(sum(pres.get(f"{n}_present") or []) * 5) for n, label in nodes
                         if pres.get(f"{n}_present")},
        "alarms": reader.alarms(start, stop, zone),
    }
    out["has_data"] = bool(hours) or any(out[k] is not None for k in ("temp", "ec", "t_out", "solar_j_cm2", "dli"))
    return out


def daily_summary(store: JournalStore, day: str, zone: str, reader=None, now: float | None = None) -> dict:
    """저장된 요약이 있으면 그것을, 없으면 계산. 지난 날짜면 계산 결과를 저장."""
    cached = store.get_daily(day, zone)
    if cached:
        return cached
    if reader is None:
        if not os.getenv("INFLUX_URL"):
            return {"date": day, "zone": zone, "has_data": False, "error": "InfluxDB 연결 설정(INFLUX_URL) 없음"}
        try:
            reader = InfluxReader()
        except Exception as e:  # noqa: BLE001
            return {"date": day, "zone": zone, "has_data": False, "error": f"InfluxDB 연결 실패: {e}"}
    try:
        s = summarize(reader, day, zone)
    except Exception as e:  # noqa: BLE001 — 요약 실패가 일지 입력을 막으면 안 됨
        msg = "InfluxDB 에 연결할 수 없습니다 — influxdb 컨테이너 상태와 INFLUX_URL 을 확인하세요" \
            if "connect" in str(e).lower() or "refused" in str(e).lower() else f"자동 기록 조회 실패: {e}"
        return {"date": day, "zone": zone, "has_data": False, "error": msg}
    _, stop = day_range(day)
    if s["has_data"] and (now or time.time()) > stop.timestamp() + 600:
        store.put_daily(day, zone, s)
    return s


# ---------------------------------------------------------------- 내보내기
COLUMNS = [("date", "날짜"), ("kind_name", "구분"), ("crop", "작물"), ("worker", "작업자"),
           ("variety", "품종"), ("plants", "정식 주수"), ("seedling_source", "묘 출처"),
           ("qty_kg", "수량(kg)"), ("lot", "로트"), ("destination", "출하처"),
           ("product", "제품·약제명"), ("ingredient", "성분"), ("target", "대상"), ("dilution", "희석배수"),
           ("water_l", "살포 물량(L)"), ("amount", "약량(mL·g)"), ("area_m2", "면적(㎡)"),
           ("phi_days", "수확 전 사용일"), ("safe_harvest_date", "수확 가능일"), ("max_uses", "최대 사용횟수"),
           ("registered", "등록 약제"), ("protective", "보호구"), ("amount_kg", "사용량(kg)"),
           ("work_type", "작업 종류"), ("severity", "정도"),
           ("water_source", "수원"), ("water_use", "용도"), ("test_org", "검사기관"), ("report_no", "성적서 번호"),
           ("test_items", "검사 항목"), ("result", "검사 결과"), ("next_due", "다음 검사일"),
           ("topic", "교육 주제"), ("instructor", "강사·기관"), ("hours", "교육 시간(h)"),
           ("attendee_count", "참석 인원"), ("attendees", "참석자"), ("memo", "메모"), ("warnings", "점검 경고")]
SUMMARY_COLUMNS = [("temp", "실내 온도 최저/평균/최고(℃)"), ("rh", "습도 평균(%)"), ("t_out", "외기 최저/최고(℃)"),
                   ("ec", "EC 평균"), ("ph", "pH 평균"), ("water_temp", "수온 최저/최고(℃)"),
                   ("solar_j_cm2", "일사 적산(J/cm²)"), ("dli", "실내 누적광량(mol/m²)"), ("rain_mm", "강우(mm)"),
                   ("irrigation", "육묘 관수(회)"), ("on_hours", "가동 시간(h)"), ("alarms", "알람(긴급/주의)")]


def _cell(v) -> str:
    if v is None:
        return ""
    if isinstance(v, bool):
        return "예" if v else "아니오"
    if isinstance(v, list):
        return " / ".join(v)
    return str(v)


def export_csv(entries: list[dict], summaries: list[dict] | None = None) -> str:
    """엑셀에서 바로 열리도록 UTF-8 BOM 포함 CSV."""
    buf = io.StringIO()
    wr = csv.writer(buf)
    wr.writerow([h for _, h in COLUMNS])
    for e in entries:
        only_pest = {"registered", "protective"}         # 농약 기록에만 의미 있는 칸
        wr.writerow([_cell(e.get(k)) if (k not in only_pest or e["kind"] == "pesticide") else ""
                     for k, _ in COLUMNS])
    if summaries:
        wr.writerow([])
        wr.writerow(["[자동 기록] 날짜"] + [h for _, h in SUMMARY_COLUMNS])
        for s in summaries:
            if not s.get("has_data"):
                continue
            t, to, wt = s.get("temp") or {}, s.get("t_out") or {}, s.get("water_temp") or {}
            row = {
                "temp": f"{t.get('min', '')}/{t.get('mean', '')}/{t.get('max', '')}" if t else "",
                "rh": (s.get("rh") or {}).get("mean", ""),
                "t_out": f"{to.get('min', '')}/{to.get('max', '')}" if to else "",
                "ec": (s.get("ec") or {}).get("mean", ""), "ph": (s.get("ph") or {}).get("mean", ""),
                "water_temp": f"{wt.get('min', '')}/{wt.get('max', '')}" if wt else "",
                "solar_j_cm2": s.get("solar_j_cm2"), "dli": s.get("dli"), "rain_mm": s.get("rain_mm"),
                "irrigation": sum((s.get("irrigation_count") or {}).values()),
                "on_hours": " ".join(f"{k} {v}" for k, v in (s.get("on_hours") or {}).items()),
                "alarms": f"{(s.get('alarms') or {}).get('critical', 0)}/{(s.get('alarms') or {}).get('warning', 0)}",
            }
            wr.writerow([s["date"]] + [_cell(row[k]) for k, _ in SUMMARY_COLUMNS])
    return "﻿" + buf.getvalue()


def today_kst() -> str:
    return datetime.now(KST).date().isoformat()
