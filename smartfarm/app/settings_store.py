"""설정 저장소 (SQLite): 작업장 · 작물 · 양액 조성.

- 웹 설정 화면(settings_api)이 쓰고, 제어 프로그램(main)이 주기적으로 읽는다.
- 항목 내용은 JSON 으로 저장해 필드가 늘어나도 테이블 변경이 필요 없다.
- 등록·수정·삭제 때마다 그 시점 내용을 settings_history 에 남긴다 (양액 처방 변경 이력,
  'GAP 기록 양식'에서 기간 중 실제로 쓴 처방을 되짚는 데 사용). 이력 시각은 한국 시각.
"""
from __future__ import annotations

import copy
import json
import math
import os
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from typing import Any

from pydantic import BaseModel, Field, model_validator

from . import recipe as recipe_calc

TABLES = {"greenhouse": "작업장", "crop": "작물", "recipe": "양액 조성"}
KST = timezone(timedelta(hours=9))
BEGINNING = "1970-01-01T00:00:00"     # 이력 기능 이전부터 있던 항목의 시작 시각
RECIPE_LABELS = {"name": "처방명", "NO3": "NO3", "NH4": "NH4", "H2PO4": "H2PO4", "K": "K", "Ca": "Ca", "Mg": "Mg",
                 "SO4": "SO4", "Fe": "Fe", "B": "B", "Mn": "Mn", "Zn": "Zn", "Cu": "Cu", "Mo": "Mo",
                 "stock_factor": "원액 배율", "stock_tank_l": "원액 탱크 L", "water_ec": "원수 EC", "note": "비고"}


def now_kst() -> str:
    return datetime.now(KST).strftime("%Y-%m-%dT%H:%M:%S")


def diff_fields(old: dict | None, new: dict | None, labels: dict = RECIPE_LABELS) -> list[str]:
    """두 처방(또는 항목) 사이에 바뀐 값 → ["K 4 → 4.5", ...]."""
    if not old or not new:
        return []
    out = []
    for k, name in labels.items():
        a, b = old.get(k), new.get(k)
        if a != b:
            fa = "-" if a in (None, "") else (f"{a:g}" if isinstance(a, (int, float)) else str(a))
            fb = "-" if b in (None, "") else (f"{b:g}" if isinstance(b, (int, float)) else str(b))
            out.append(f"{name} {fa} → {fb}")
    return out


# ---------------------------------------------------------------- 모델
class Greenhouse(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    zone: str = Field("zone1", pattern=r"^[A-Za-z0-9_-]{1,30}$")
    length_m: float = Field(gt=0, le=1000)        # 길이
    width_m: float = Field(gt=0, le=500)          # 폭
    eave_height_m: float = Field(gt=0, le=20)     # 측고
    ridge_height_m: float = Field(gt=0, le=25)    # 동고
    spans: int = Field(1, ge=1, le=50)             # 연동 수 (단동 = 1)
    gutters: int = Field(ge=1, le=2000)           # NFT 베드(거터) 수
    gutter_length_m: float = Field(gt=0, le=200)
    plant_spacing_cm: float = Field(gt=0, le=200)  # 거터 내 주간 거리
    flow_per_gutter_lpm: float = Field(1.5, gt=0, le=20)  # 거터당 유량
    tank_volume_l: float = Field(gt=0, le=100000)
    active_crop_id: int | None = None

    @model_validator(mode="after")
    def _check(self):
        if self.ridge_height_m < self.eave_height_m:
            raise ValueError("동고(지붕 꼭대기 높이)는 측고 이상이어야 합니다")
        return self


class Crop(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    variety: str = ""
    recipe_id: int | None = None
    heat_on: float = 12.0
    heat_off: float = 14.0
    vent_on: float = 20.0      # 천창 열기 시작 온도
    fan_on: float = 26.0       # 배기팬 (창을 다 열어도 더울 때)
    fan_off: float = 24.0
    cool_on: float = 25.0
    cool_off: float = 23.0
    hd_fog_on: float = 7.0
    hd_fog_off: float = 4.5
    ec_target: float = Field(1.4, gt=0, le=6)
    ph_target: float = Field(6.0, ge=4, le=8)
    water_temp_min: float = 16.0
    water_temp_max: float = 22.0
    note: str = ""

    @model_validator(mode="after")
    def _check(self):
        errs = []
        if not self.heat_on < self.heat_off:
            errs.append("난방 켜짐 < 난방 꺼짐")
        if not self.fan_off < self.fan_on:
            errs.append("환기 꺼짐 < 환기 켜짐")
        if not self.heat_off < self.vent_on:
            errs.append("난방 꺼짐 < 창 열림 시작")
        if not self.cool_off < self.cool_on:
            errs.append("냉방 꺼짐 < 냉방 켜짐")
        if not self.heat_off < self.cool_off:
            errs.append("난방 꺼짐 < 냉방 꺼짐")
        if not self.hd_fog_off < self.hd_fog_on:
            errs.append("포그 꺼짐 HD < 포그 켜짐 HD")
        if not self.water_temp_min + 3 <= self.water_temp_max:
            errs.append("양액 최저 수온 + 3 ≤ 최고 수온 (칠러·히터 구간 겹침 방지)")
        if errs:
            raise ValueError("설정값 순서 오류: " + ", ".join(errs))
        return self


class Recipe(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    NO3: float = Field(ge=0, le=40)
    NH4: float = Field(0, ge=0, le=10)
    H2PO4: float = Field(ge=0, le=10)
    K: float = Field(ge=0, le=30)
    Ca: float = Field(ge=0, le=20)
    Mg: float = Field(ge=0, le=10)
    SO4: float = Field(ge=0, le=20)
    Fe: float = Field(0, ge=0, le=10)    # mg/L
    B: float = Field(0, ge=0, le=5)
    Mn: float = Field(0, ge=0, le=5)
    Zn: float = Field(0, ge=0, le=2)
    Cu: float = Field(0, ge=0, le=1)
    Mo: float = Field(0, ge=0, le=1)
    stock_factor: float = Field(100, gt=0, le=500)   # 원액 배율
    stock_tank_l: float = Field(200, gt=0, le=5000)  # 원액 탱크 용량
    water_ec: float = Field(0.2, ge=0, le=3)         # 원수 EC
    note: str = ""


MODELS = {"greenhouse": Greenhouse, "crop": Crop, "recipe": Recipe}


# ---------------------------------------------------------------- 계산
def greenhouse_summary(g: Greenhouse) -> dict:
    area = g.length_m * g.width_m
    volume = area * (g.eave_height_m + g.ridge_height_m) / 2
    per_gutter = math.floor(g.gutter_length_m * 100 / g.plant_spacing_cm)
    total_flow = g.gutters * g.flow_per_gutter_lpm
    return {
        "area_m2": round(area, 1),
        "area_pyeong": round(area / 3.3058, 1),
        "span_width_m": round(g.width_m / g.spans, 2),
        "volume_m3": round(volume, 1),
        "plants_per_gutter": per_gutter,
        "plants_total": per_gutter * g.gutters,
        "total_flow_lpm": round(total_flow, 1),
        # 정상 유량의 70% 미만이면 펌프·배관 이상으로 판단
        "flow_alarm_lpm": round(total_flow * 0.7, 1),
        # 탱크가 전체 유량 15분 분량 이상이면 수위·EC 변동이 안정적 (경험값)
        "tank_ok": g.tank_volume_l >= total_flow * 30 * 0.5,
        "tank_recommended_l": round(total_flow * 30 * 0.5),
    }


# ---------------------------------------------------------------- 저장소
class SettingsStore:
    def __init__(self, path: str):
        self.path = path
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        self._lock = threading.Lock()
        with self._conn() as c:
            for t in TABLES:
                c.execute(f"CREATE TABLE IF NOT EXISTS {t} ("
                          "id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL, "
                          "updated_at TEXT DEFAULT CURRENT_TIMESTAMP)")
            c.execute("CREATE TABLE IF NOT EXISTS settings_history (id INTEGER PRIMARY KEY AUTOINCREMENT, "
                      "tbl TEXT NOT NULL, item_id INTEGER NOT NULL, data TEXT, changed_at TEXT NOT NULL)")
            c.execute("CREATE INDEX IF NOT EXISTS settings_history_item ON settings_history(tbl, item_id, changed_at)")
            # 이력 기능 이전부터 있던 항목: '처음부터' 유효한 것으로 한 번 기록
            for t in TABLES:
                c.execute(f"INSERT INTO settings_history(tbl, item_id, data, changed_at) "
                          f"SELECT ?, id, data, ? FROM {t} WHERE id NOT IN "
                          f"(SELECT item_id FROM settings_history WHERE tbl=?)", (t, BEGINNING, t))
        if not self.list("recipe"):
            self._seeding = True                  # 기본 처방은 '처음부터' 유효
            try:
                self._seed()
            finally:
                self._seeding = False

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

    now = staticmethod(now_kst)        # 시험에서 시각을 바꿔 넣을 수 있음

    def _log(self, c, t: str, item_id: int, data: str | None) -> None:
        last = c.execute("SELECT data FROM settings_history WHERE tbl=? AND item_id=? ORDER BY changed_at DESC, id DESC "
                         "LIMIT 1", (t, item_id)).fetchone()
        if last is not None and last["data"] == data:
            return                                         # 내용이 같으면 이력 남기지 않음
        c.execute("INSERT INTO settings_history(tbl, item_id, data, changed_at) VALUES (?,?,?,?)",
                  (t, item_id, data, BEGINNING if getattr(self, "_seeding", False) else self.now()))

    def _check_table(self, t: str) -> None:
        if t not in TABLES:
            raise KeyError(t)

    # CRUD ---------------------------------------------------------------
    def list(self, t: str) -> list[dict]:
        self._check_table(t)
        with self._conn() as c:
            rows = c.execute(f"SELECT id, data, updated_at FROM {t} ORDER BY id").fetchall()
        return [{"id": r["id"], **json.loads(r["data"]), "updated_at": r["updated_at"]} for r in rows]

    def get(self, t: str, item_id: int) -> dict | None:
        self._check_table(t)
        with self._conn() as c:
            r = c.execute(f"SELECT id, data, updated_at FROM {t} WHERE id=?", (item_id,)).fetchone()
        return {"id": r["id"], **json.loads(r["data"]), "updated_at": r["updated_at"]} if r else None

    def create(self, t: str, data: dict) -> dict:
        obj = MODELS[t](**data)
        self._check_refs(t, obj)
        with self._conn() as c:
            cur = c.execute(f"INSERT INTO {t}(data) VALUES (?)", (obj.model_dump_json(),))
            new_id = cur.lastrowid
            self._log(c, t, new_id, obj.model_dump_json())
        return self.get(t, new_id)

    def update(self, t: str, item_id: int, data: dict) -> dict | None:
        obj = MODELS[t](**data)
        self._check_refs(t, obj)
        with self._conn() as c:
            n = c.execute(f"UPDATE {t} SET data=?, updated_at=CURRENT_TIMESTAMP WHERE id=?",
                          (obj.model_dump_json(), item_id)).rowcount
            if n:
                self._log(c, t, item_id, obj.model_dump_json())
        return self.get(t, item_id) if n else None

    def delete(self, t: str, item_id: int) -> bool:
        self._check_table(t)
        if t == "crop" and any(g.get("active_crop_id") == item_id for g in self.list("greenhouse")):
            raise ValueError("작업장에서 재배 중인 작물은 삭제할 수 없습니다")
        if t == "recipe" and any(c.get("recipe_id") == item_id for c in self.list("crop")):
            raise ValueError("작물에 연결된 양액 조성은 삭제할 수 없습니다")
        with self._conn() as c:
            n = c.execute(f"DELETE FROM {t} WHERE id=?", (item_id,)).rowcount
            if n:
                self._log(c, t, item_id, None)
            return n > 0

    def _check_refs(self, t: str, obj: BaseModel) -> None:
        if t == "greenhouse" and obj.active_crop_id is not None and not self.get("crop", obj.active_crop_id):
            raise ValueError("존재하지 않는 작물입니다")
        if t == "crop" and obj.recipe_id is not None and not self.get("recipe", obj.recipe_id):
            raise ValueError("존재하지 않는 양액 조성입니다")

    # 변경 이력 ---------------------------------------------------------------
    def history(self, t: str, item_id: int) -> list[dict]:
        """→ [{"changed_at", "data"(삭제면 None), "changes": [바뀐 값]}] 오래된 것부터."""
        self._check_table(t)
        with self._conn() as c:
            rows = c.execute("SELECT data, changed_at FROM settings_history WHERE tbl=? AND item_id=? "
                             "ORDER BY changed_at, id", (t, item_id)).fetchall()
        out, prev = [], None
        for r in rows:
            d = json.loads(r["data"]) if r["data"] else None
            out.append({"changed_at": r["changed_at"], "data": d, "deleted": d is None,
                        "changes": diff_fields(prev, d) if t == "recipe" else []})
            prev = d
        return out

    def state_at(self, t: str, item_id: int, ts: str) -> tuple[dict | None, str | None]:
        """ts 시각의 항목 내용과 그 내용이 시작된 시각."""
        with self._conn() as c:
            r = c.execute("SELECT data, changed_at FROM settings_history WHERE tbl=? AND item_id=? AND changed_at<=? "
                          "ORDER BY changed_at DESC, id DESC LIMIT 1", (t, item_id, ts)).fetchone()
        if not r or r["data"] is None:
            return None, None
        return {"id": item_id, **json.loads(r["data"])}, r["changed_at"]

    def recipes_used(self, zone: str, start_ts: str, end_ts: str) -> list[dict]:
        """기간 중 zone 작업장에서 실제로 쓴 처방(버전)들.
        → [{"recipe", "crop", "greenhouse", "valid_from", "valid_to"(None = 기간 끝까지), "changes"}]"""
        with self._conn() as c:
            gh_ids = [r[0] for r in c.execute("SELECT DISTINCT item_id FROM settings_history WHERE tbl='greenhouse'")]
            points = [r[0] for r in c.execute("SELECT DISTINCT changed_at FROM settings_history WHERE changed_at>? "
                                              "AND changed_at<=? ORDER BY changed_at", (start_ts, end_ts))]
        segs: list[dict] = []
        for p in [start_ts] + points:
            seen = set()
            for gid in gh_ids:
                gh, t_gh = self.state_at("greenhouse", gid, p)
                if not gh or gh.get("zone") != zone or not gh.get("active_crop_id"):
                    continue
                crop, t_cr = self.state_at("crop", gh["active_crop_id"], p)
                if not crop or not crop.get("recipe_id"):
                    continue
                rc, t_rc = self.state_at("recipe", crop["recipe_id"], p)
                if not rc:
                    continue
                key = (gid, json.dumps(rc, sort_keys=True))
                seen.add(key)
                cur = next((s for s in segs if s["_key"] == key and s["valid_to"] is None), None)
                if cur:
                    cur["crop"], cur["greenhouse"] = crop, gh       # 작물 설정만 바뀐 경우 최신으로
                    continue
                prev = next((s for s in reversed(segs) if s["_key"][0] == gid and s["valid_to"] is None), None)
                if prev:
                    prev["valid_to"] = p
                segs.append({"_key": key, "recipe": rc, "crop": crop, "greenhouse": gh,
                             "valid_from": max(x for x in (t_gh, t_cr, t_rc) if x) if p == start_ts else p,
                             "valid_to": None,
                             "changes": diff_fields(prev["recipe"], rc) if prev and prev["recipe"]["id"] == rc["id"]
                             else ([f"처방 교체: {prev['recipe']['name']} → {rc['name']}"] if prev else [])})
            for s in segs:                                   # 이 시점에 더는 쓰이지 않는 처방은 종료
                if s["valid_to"] is None and s["_key"] not in seen:
                    s["valid_to"] = p
        for s in segs:
            s.pop("_key")
        return segs

    # 계산 포함 조회 ---------------------------------------------------------
    def recipe_result(self, item_id: int) -> dict | None:
        r = self.get("recipe", item_id)
        if not r:
            return None
        return calc_recipe(r)

    # 제어 프로그램 연동 ------------------------------------------------------
    def active_profile(self, zone: str) -> dict | None:
        gh = next((g for g in self.list("greenhouse") if g["zone"] == zone), None)
        if not gh:
            return None
        crop = self.get("crop", gh["active_crop_id"]) if gh.get("active_crop_id") else None
        return {"greenhouse": gh, "crop": crop,
                "summary": greenhouse_summary(Greenhouse(**_fields(gh, Greenhouse)))}

    def _seed(self) -> None:
        """참고용 기본 처방 (실제 사용 전 확인 필요)."""
        micro = {"Fe": 3.0, "B": 0.5, "Mn": 0.5, "Zn": 0.05, "Cu": 0.02, "Mo": 0.01}
        enshi = {"NO3": 16, "NH4": 1.33, "H2PO4": 1.33, "K": 8, "Ca": 4, "Mg": 2, "SO4": 2}
        r1 = self.create("recipe", {"name": "엔시 표준 처방(원시처방)", **enshi, **micro,
                                    "note": "범용 참고 처방. 예상 EC 약 2.3"})
        half = {k: round(v / 2, 2) for k, v in enshi.items()}
        r2 = self.create("recipe", {"name": "상추 NFT (엔시 1/2)", **half, **micro,
                                    "note": "엽채류 참고 처방. 예상 EC 약 1.3 — 현장 기준으로 조정"})
        self.create("crop", {"name": "상추", "variety": "청치마", "recipe_id": r2["id"],
                             "ec_target": 1.3, "ph_target": 6.0,
                             "note": "참고 설정값 — 품종·계절별 조정 필요"})
        _ = r1


def _fields(d: dict, model: type[BaseModel]) -> dict:
    return {k: v for k, v in d.items() if k in model.model_fields}


def calc_recipe(r: dict) -> dict:
    macro = {k: r[k] for k in recipe_calc.MACRO_KEYS}
    micro = {k: r.get(k, 0) for k in recipe_calc.MICRO}
    return recipe_calc.calculate(macro, micro, r["stock_factor"], r["stock_tank_l"],
                                 r["water_ec"]).as_dict()


def apply_profile(cfg: dict, profile: dict | None) -> dict:
    """config.yaml 설정 위에 작물·작업장 설정을 덮어쓴 새 설정을 돌려준다."""
    out = copy.deepcopy(cfg)
    if not profile:
        return out
    crop = profile.get("crop")
    if crop:
        sp = out["climate"]["setpoints"]
        for k in ("heat_on", "heat_off", "fan_on", "fan_off", "cool_on", "cool_off",
                  "hd_fog_on", "hd_fog_off"):
            sp[k] = crop[k]
        if "vent_on" in crop:
            sp["vent_on"] = crop["vent_on"]
        n = out["nutrient"]
        n["ec_target"], n["ph_target"] = crop["ec_target"], crop["ph_target"]
        nft = n["nft"]
        nft["water_heater_on"] = crop["water_temp_min"]
        nft["water_heater_off"] = crop["water_temp_min"] + 1.5
        nft["chiller_on"] = crop["water_temp_max"]
        nft["chiller_off"] = crop["water_temp_max"] - 1.5
    summary: dict[str, Any] = profile.get("summary") or {}
    if summary.get("flow_alarm_lpm"):
        out["nutrient"]["nft"]["flow_min_lpm"] = summary["flow_alarm_lpm"]
    return out
