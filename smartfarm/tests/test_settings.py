import os

import pytest
import yaml

os.environ["SETTINGS_AUTOSTART"] = "0"
from fastapi.testclient import TestClient  # noqa: E402

from app.controller import ClimateController  # noqa: E402
from app.settings_api import create_app  # noqa: E402
from app.settings_store import SettingsStore, apply_profile  # noqa: E402

with open("config/config.yaml", encoding="utf-8") as f:
    CFG = yaml.safe_load(f)

GH = {"name": "1동", "zone": "zone1", "length_m": 50, "width_m": 8, "eave_height_m": 3,
      "ridge_height_m": 5, "gutters": 20, "gutter_length_m": 12, "plant_spacing_cm": 20,
      "flow_per_gutter_lpm": 1.5, "tank_volume_l": 1000}


@pytest.fixture
def client(tmp_path):
    return TestClient(create_app(str(tmp_path / "s.db")))


def test_seed_has_recipes_and_crop(client):
    assert len(client.get("/api/recipe").json()) == 2
    crops = client.get("/api/crop").json()
    assert crops[0]["name"] == "상추" and crops[0]["recipe_id"]


def test_greenhouse_register_and_summary(client):
    crop_id = client.get("/api/crop").json()[0]["id"]
    r = client.post("/api/greenhouse", json={**GH, "active_crop_id": crop_id})
    assert r.status_code == 201, r.text
    s = r.json()["summary"]
    assert s["area_m2"] == 400 and s["volume_m3"] == 1600
    assert s["plants_total"] == 20 * 60
    assert s["total_flow_lpm"] == 30 and s["flow_alarm_lpm"] == 21
    assert s["tank_ok"] is True


def test_invalid_input_returns_korean_message(client):
    r = client.post("/api/greenhouse", json={**GH, "ridge_height_m": 2})
    assert r.status_code == 422 and "동고" in r.json()["detail"]
    r = client.post("/api/crop", json={"name": "x", "heat_on": 20, "heat_off": 18})
    assert r.status_code == 422 and "난방" in r.json()["detail"]


def test_recipe_crud_and_preview(client):
    body = {"name": "테스트", "NO3": 16, "NH4": 1.33, "H2PO4": 1.33, "K": 8, "Ca": 4, "Mg": 2, "SO4": 2}
    pv = client.post("/api/recipe-preview", json=body).json()
    assert pv["g_per_1000l"]["KNO3"] == pytest.approx(808.8, abs=1)
    rid = client.post("/api/recipe", json=body).json()["id"]
    upd = client.put(f"/api/recipe/{rid}", json={**body, "stock_factor": 200}).json()
    assert upd["result"]["stock"]["A"]["Ca(NO3)2·4H2O"] == pytest.approx(37.78, abs=0.05)
    assert client.delete(f"/api/recipe/{rid}").status_code == 204


def test_cannot_delete_in_use(client):
    crop = client.get("/api/crop").json()[0]
    assert client.delete(f"/api/recipe/{crop['recipe_id']}").status_code == 422
    client.post("/api/greenhouse", json={**GH, "active_crop_id": crop["id"]})
    assert client.delete(f"/api/crop/{crop['id']}").status_code == 422


def test_unknown_reference_rejected(client):
    assert client.post("/api/greenhouse", json={**GH, "active_crop_id": 999}).status_code == 422


def test_login_required_when_configured(client, monkeypatch):
    monkeypatch.setenv("SETTINGS_USER", "farm")
    monkeypatch.setenv("SETTINGS_PASSWORD", "pw")
    assert client.get("/api/crop").status_code == 401
    assert client.get("/api/crop", auth=("farm", "pw")).status_code == 200


def test_settings_page_served(client):
    r = client.get("/")
    assert r.status_code == 200 and "스마트팜 설정" in r.text


def test_profile_overrides_controller_config(tmp_path):
    st = SettingsStore(str(tmp_path / "s.db"))
    crop = st.create("crop", {"name": "바질", "heat_on": 16, "heat_off": 18, "fan_on": 27, "fan_off": 25,
                              "cool_on": 30, "cool_off": 28, "ec_target": 1.8, "ph_target": 5.9,
                              "water_temp_min": 18, "water_temp_max": 24})
    st.create("greenhouse", {**GH, "active_crop_id": crop["id"]})
    cfg = apply_profile(CFG, st.active_profile("zone1"))
    assert cfg["climate"]["setpoints"]["heat_on"] == 16
    assert cfg["nutrient"]["ec_target"] == 1.8
    assert cfg["nutrient"]["nft"]["chiller_on"] == 24
    assert cfg["nutrient"]["nft"]["flow_min_lpm"] == 21
    assert CFG["nutrient"]["ec_target"] == 1.4  # 원본은 변경되지 않음
    assert apply_profile(CFG, st.active_profile("other")) == CFG


def test_controller_applies_new_setpoints_at_runtime():
    c = ClimateController(dict(CFG["climate"]))
    sp = dict(CFG["climate"]["setpoints"], heat_on=16, heat_off=18)
    c.apply_setpoints(sp)
    assert (c.h_heat.on, c.h_heat.off) == (16, 18)
    with pytest.raises(ValueError):
        c.apply_setpoints(dict(sp, cool_off=10))
    assert (c.h_heat.on, c.h_heat.off) == (16, 18)  # 잘못된 값은 적용 안 됨
