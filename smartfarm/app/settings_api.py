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
from fastapi.responses import FileResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from pydantic import ValidationError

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
