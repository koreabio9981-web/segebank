"""설정 화면 서버: 작업장 · 작물 · 양액 조성 등록.

실행: uvicorn app.settings_api:app --host 0.0.0.0 --port 8000
접속: http://<서버IP>:8000
SETTINGS_USER / SETTINGS_PASSWORD 환경변수를 설정하면 로그인(Basic 인증)을 요구한다.
"""
from __future__ import annotations

import os
import secrets
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse, Response
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import ValidationError

from . import journal as jr
from . import recipe as recipe_calc
from .settings_store import (TABLES, Greenhouse, SettingsStore, _fields, calc_recipe,
                             greenhouse_summary)

STATIC = Path(__file__).parent / "static"
security = HTTPBasic(auto_error=False)


def require_login(cred: HTTPBasicCredentials | None = Depends(security)) -> None:
    user, pw = os.getenv("SETTINGS_USER"), os.getenv("SETTINGS_PASSWORD")
    if not user:
        return
    ok = cred is not None and secrets.compare_digest(cred.username, user) \
        and secrets.compare_digest(cred.password, pw or "")
    if not ok:
        raise HTTPException(401, "로그인이 필요합니다", headers={"WWW-Authenticate": "Basic"})


def create_app(db_path: str | None = None) -> FastAPI:
    store = SettingsStore(db_path or os.getenv("SETTINGS_DB", "data/settings.db"))
    app = FastAPI(title="스마트팜 설정", dependencies=[Depends(require_login)])
    app.state.store = store
    journal = jr.JournalStore(store.path)
    app.state.journal = journal
    app.state.journal_reader = None          # 시험용 가짜 InfluxDB 읽기 객체를 넣을 수 있음

    def table(name: str) -> str:
        if name not in TABLES:
            raise HTTPException(404, "알 수 없는 항목")
        return name

    def enrich(t: str, item: dict) -> dict:
        try:
            if t == "greenhouse":
                item["summary"] = greenhouse_summary(Greenhouse(**_fields(item, Greenhouse)))
            elif t == "recipe":
                item["result"] = calc_recipe(item)
        except (ValueError, ValidationError) as e:
            item["error"] = str(e)
        return item

    def guard(fn, *a):
        try:
            return fn(*a)
        except ValidationError as e:
            msgs = [(f"{'.'.join(map(str, x['loc']))}: " if x["loc"] else "")
                    + x["msg"].removeprefix("Value error, ") for x in e.errors()]
            raise HTTPException(422, " / ".join(msgs))
        except ValueError as e:
            raise HTTPException(422, str(e))

    @app.get("/", include_in_schema=False)
    def index():
        return FileResponse(STATIC / "settings.html")

    @app.get("/api/meta")
    def meta():
        return {"tables": TABLES, "macro": recipe_calc.MACRO_KEYS, "micro": list(recipe_calc.MICRO)}

    @app.post("/api/recipe-preview")
    def preview(body: dict):
        """저장하지 않고 계산만 (입력 중 실시간 미리보기)."""
        from .settings_store import Recipe
        r = guard(lambda: Recipe(**body))
        return calc_recipe(r.model_dump())

    @app.get("/api/profile/{zone}")
    def profile(zone: str):
        return store.active_profile(zone) or {}

    # ------------------------------------------------------------ 영농일지
    # (아래 /api/{t} 일반 경로보다 먼저 등록해야 함)
    @app.get("/api/journal")
    def journal_list(zone: str | None = None, start: str | None = None, end: str | None = None,
                     kind: str | None = None):
        return journal.list(zone, start, end, kind)

    @app.post("/api/journal", status_code=201)
    def journal_create(body: dict):
        return guard(journal.create, body)

    @app.put("/api/journal/{item_id}")
    def journal_update(item_id: int, body: dict):
        item = guard(journal.update, item_id, body)
        if item is None:
            raise HTTPException(404, "기록이 없습니다")
        return item

    @app.delete("/api/journal/{item_id}", status_code=204)
    def journal_delete(item_id: int):
        if not journal.delete(item_id):
            raise HTTPException(404, "기록이 없습니다")

    @app.get("/api/journal-summary")
    def journal_summary(date: str | None = None, zone: str = "zone1"):
        day = guard(lambda: jr.Date.fromisoformat(date or jr.today_kst()).isoformat())
        return jr.daily_summary(journal, day, zone, app.state.journal_reader)

    @app.get("/api/journal-phi")
    def journal_phi(zone: str = "zone1", date: str | None = None):
        return journal.harvest_restrictions(zone, date or jr.today_kst())

    def period(start: str, end: str) -> list[str]:
        d0 = guard(lambda: jr.Date.fromisoformat(start))
        d1 = guard(lambda: jr.Date.fromisoformat(end))
        if d1 < d0 or (d1 - d0).days > 366:
            raise HTTPException(422, "기간은 시작일 ~ 종료일, 최대 1년")
        return [(d0 + jr.timedelta(days=i)).isoformat() for i in range((d1 - d0).days + 1)]

    @app.get("/api/journal-farm")
    def farm_get():
        return journal.get_farm()

    @app.put("/api/journal-farm")
    def farm_put(body: dict):
        return journal.put_farm(body)

    def recipe_list(zone: str | None) -> list[dict]:
        """구역 작업장의 사용 중인 처방. 작업장·작물·처방이 연결돼 있지 않으면 등록된 처방 전부."""
        out = []
        for gh in [g for g in store.list("greenhouse") if zone is None or g["zone"] == zone]:
            crop = store.get("crop", gh["active_crop_id"]) if gh.get("active_crop_id") else None
            rc = store.get("recipe", crop["recipe_id"]) if crop and crop.get("recipe_id") else None
            if rc and all(x["recipe"]["id"] != rc["id"] for x in out):
                out.append({"recipe": rc, "crop": crop, "greenhouse": gh})
        if not out:
            out = [{"recipe": rc, "crop": None, "greenhouse": None} for rc in store.list("recipe")]
        for x in out:
            try:
                x["result"] = calc_recipe(x["recipe"])
            except (ValueError, ValidationError) as e:
                x["result"] = {"warnings": [f"계산 오류: {e}"]}
        return out

    @app.get("/api/journal-export.xlsx")
    def journal_xlsx(start: str, end: str, zone: str | None = None):
        """GAP 기록 양식 엑셀 (시트 9개)."""
        from .journal_forms import build_workbook
        days = period(start, end)
        sums = {d: jr.daily_summary(journal, d, zone, app.state.journal_reader) for d in days} if zone else {}
        before = jr.Date.fromisoformat(start) - jr.timedelta(days=1)
        prior: dict = {}
        for e in journal.list(zone, end=before.isoformat()):   # 기간 전 마지막 용수 검사(수원·용도별)·교육
            if e["kind"] == "water_test":
                prior[("w", e.get("water_source"), e.get("water_use"))] = e
            elif e["kind"] == "training":
                prior[("t",)] = e
        data = build_workbook(journal.list(zone, start, end), sums, journal.get_farm(), start, end, zone,
                              sorted(prior.values(), key=lambda e: e["date"]), recipe_list(zone))
        name = f"GAP-record_{zone or 'all'}_{start}_{end}.xlsx"
        return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                        headers={"Content-Disposition": f'attachment; filename="{name}"'})

    @app.get("/api/journal-reminders")
    def journal_reminders(zone: str = "zone1", date: str | None = None):
        return journal.reminders(zone, date or jr.today_kst())

    @app.get("/api/journal-export.csv")
    def journal_export(start: str, end: str, zone: str | None = None, kind: str | None = None,
                       summary: bool = True):
        days = period(start, end)
        entries = journal.list(zone, start, end, kind)
        sums = None
        if summary and zone:
            sums = [jr.daily_summary(journal, d, zone, app.state.journal_reader) for d in days]
        name = f"farm-journal_{zone or 'all'}_{start}_{end}.csv"
        return Response(jr.export_csv(entries, sums), media_type="text/csv; charset=utf-8",
                        headers={"Content-Disposition": f'attachment; filename="{name}"'})

    @app.get("/api/{t}")
    def list_items(t: str):
        t = table(t)
        return [enrich(t, x) for x in store.list(t)]

    @app.get("/api/{t}/{item_id}")
    def get_item(t: str, item_id: int):
        item = store.get(table(t), item_id)
        if not item:
            raise HTTPException(404, "없는 항목")
        return enrich(t, item)

    @app.post("/api/{t}", status_code=201)
    def create_item(t: str, body: dict):
        t = table(t)
        return enrich(t, guard(store.create, t, body))

    @app.put("/api/{t}/{item_id}")
    def update_item(t: str, item_id: int, body: dict):
        t = table(t)
        item = guard(store.update, t, item_id, body)
        if not item:
            raise HTTPException(404, "없는 항목")
        return enrich(t, item)

    @app.delete("/api/{t}/{item_id}", status_code=204)
    def delete_item(t: str, item_id: int):
        if not guard(store.delete, table(t), item_id):
            raise HTTPException(404, "없는 항목")

    return app


app = create_app() if os.getenv("SETTINGS_AUTOSTART", "1") == "1" else None
