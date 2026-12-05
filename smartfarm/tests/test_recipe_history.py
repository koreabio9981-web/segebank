"""양액 처방 변경 이력: 기록, 시점별 복원, 기간 중 사용 처방, GAP 양식 반영."""
import io
import os

import pytest

os.environ["SETTINGS_AUTOSTART"] = "0"
from fastapi.testclient import TestClient  # noqa: E402
from openpyxl import load_workbook  # noqa: E402

from app.settings_api import create_app  # noqa: E402
from app.settings_store import BEGINNING, SettingsStore, diff_fields  # noqa: E402

GH = {"name": "1동", "zone": "zone1", "length_m": 50, "width_m": 8, "eave_height_m": 3, "ridge_height_m": 5,
      "gutters": 20, "gutter_length_m": 12, "plant_spacing_cm": 20, "tank_volume_l": 1000}


class Clock:
    def __init__(self, t):
        self.t = t

    def __call__(self):
        return self.t


@pytest.fixture
def store(tmp_path):
    s = SettingsStore(str(tmp_path / "s.db"))
    s.now = Clock("2026-11-01T09:00:00")
    return s


def setup_zone(s):
    crop = next(c for c in s.list("crop") if c["name"] == "상추")
    rc = s.get("recipe", crop["recipe_id"])
    s.create("greenhouse", {**GH, "active_crop_id": crop["id"]})
    return crop, rc


def test_seed_items_are_valid_from_beginning_and_updates_logged(store):
    _, rc = setup_zone(store)
    h = store.history("recipe", rc["id"])
    assert h[0]["changed_at"] == BEGINNING                       # 처음 만든(기본) 처방
    store.now.t = "2026-11-10T08:00:00"
    body = {k: v for k, v in rc.items() if k not in ("id", "updated_at")}
    store.update("recipe", rc["id"], {**body, "K": 4.5})
    store.update("recipe", rc["id"], {**body, "K": 4.5})         # 같은 내용 → 이력 안 남김
    h = store.history("recipe", rc["id"])
    assert len(h) == 2 and h[1]["changes"] == ["K 4 → 4.5"]
    old, since = store.state_at("recipe", rc["id"], "2026-11-09T23:59:59")
    assert old["K"] == 4 and since == BEGINNING
    assert store.state_at("recipe", rc["id"], "2026-11-10T08:00:00")[0]["K"] == 4.5


def test_recipes_used_splits_period_by_version_and_swap(store):
    crop, rc = setup_zone(store)
    body = {k: v for k, v in rc.items() if k not in ("id", "updated_at")}
    store.now.t = "2026-11-10T08:00:00"
    store.update("recipe", rc["id"], {**body, "K": 4.5})         # 처방 수정
    std = next(r for r in store.list("recipe") if r["id"] != rc["id"])
    store.now.t = "2026-11-20T08:00:00"
    cbody = {k: v for k, v in crop.items() if k not in ("id", "updated_at")}
    store.update("crop", crop["id"], {**cbody, "recipe_id": std["id"]})   # 다른 처방으로 교체
    segs = store.recipes_used("zone1", "2026-11-01T00:00:00", "2026-11-30T23:59:59")
    assert [(s["recipe"]["name"], s["recipe"]["K"], s["valid_from"], s["valid_to"]) for s in segs] == [
        ("상추 NFT (엔시 1/2)", 4, "2026-11-01T09:00:00", "2026-11-10T08:00:00"),   # 작업장 등록 시각부터
        ("상추 NFT (엔시 1/2)", 4.5, "2026-11-10T08:00:00", "2026-11-20T08:00:00"),
        (std["name"], 8, "2026-11-20T08:00:00", None)]
    assert segs[1]["changes"] == ["K 4 → 4.5"]
    assert segs[2]["changes"][0].startswith("처방 교체")
    # 기간을 앞쪽으로 잡으면 첫 버전만
    assert len(store.recipes_used("zone1", "2026-11-01T00:00:00", "2026-11-05T23:59:59")) == 1
    assert store.recipes_used("zone2", "2026-11-01T00:00:00", "2026-11-30T23:59:59") == []


def test_deleted_recipe_still_reconstructed(store):
    crop, rc = setup_zone(store)
    std = next(r for r in store.list("recipe") if r["id"] != rc["id"])
    store.now.t = "2026-11-15T08:00:00"
    cbody = {k: v for k, v in crop.items() if k not in ("id", "updated_at")}
    store.update("crop", crop["id"], {**cbody, "recipe_id": std["id"]})
    store.now.t = "2026-11-16T08:00:00"
    assert store.delete("recipe", rc["id"])                      # 옛 처방 삭제해도
    segs = store.recipes_used("zone1", "2026-11-01T00:00:00", "2026-11-30T23:59:59")
    assert segs[0]["recipe"]["name"] == "상추 NFT (엔시 1/2)"     # 기간 중 썼던 내용은 이력에서 복원
    assert store.history("recipe", rc["id"])[-1]["deleted"]


def test_diff_fields():
    assert diff_fields({"K": 4, "note": ""}, {"K": 4.5, "note": "여름"}) == ["K 4 → 4.5", "비고 - → 여름"]
    assert diff_fields(None, {"K": 1}) == []


def test_api_history_and_xlsx_versions(tmp_path):
    app = create_app(str(tmp_path / "s.db"))
    st = app.state.store
    st.now = Clock("2026-11-01T09:00:00")
    c = TestClient(app)
    crop, rc = setup_zone(st)
    body = {k: v for k, v in rc.items() if k not in ("id", "updated_at")}
    st.now.t = "2026-11-10T08:00:00"
    assert c.put(f"/api/recipe/{rc['id']}", json={**body, "Ca": 2.2}).status_code == 200
    h = c.get(f"/api/recipe-history/{rc['id']}").json()
    assert h[-1]["changes"] == ["Ca 2 → 2.2"]
    r = c.get("/api/journal-export.xlsx", params={"start": "2026-11-01", "end": "2026-11-30", "zone": "zone1"})
    ws = load_workbook(io.BytesIO(r.content))["양액조성"]
    text = "\n".join(str(v) for row in ws.iter_rows(values_only=True) for v in row if v is not None)
    assert "(이전 처방)" in text and "(사용 중)" in text
    assert "2026-11-01 09:00 ~ 2026-11-10 08:00 까지" in text
    assert "Ca 2 → 2.2" in text
