"""영농일지: 입력·GAP 점검·자동 기록·CSV 내보내기 시험."""
import os

import pytest

os.environ["SETTINGS_AUTOSTART"] = "0"
from fastapi.testclient import TestClient  # noqa: E402

from app import journal as jr  # noqa: E402
from app.settings_api import create_app  # noqa: E402

PEST = {"date": "2026-11-10", "zone": "zone1", "kind": "pesticide", "worker": "김농부", "crop": "상추",
        "product": "테스트수화제", "ingredient": "성분A", "target": "노균병", "dilution": 2000,
        "water_l": 100, "area_m2": 1650, "phi_days": 7, "max_uses": 2}


class FakeReader:
    """5분 간격 하루치(288개) 가짜 측정값."""

    def __init__(self, empty=False):
        self.empty = empty

    def series(self, start, stop, zone, meas, fields, fn):
        if self.empty:
            return {}
        n = 288
        data = {
            "climate": {"temp": [15 + 10 * (i / n) for i in range(n)], "rh": [70.0] * n, "hd": [4.0] * n},
            "weather": {"t_out": [2.0 + 8 * (i / n) for i in range(n)], "solar_day": [i * 5.0 for i in range(n)],
                        "dli": [i * 0.05 for i in range(n)], "rain_day": [0.0] * 100 + [3.5] * 188,
                        "wind": [2.0] * 287 + [9.5]},
            "nutrient": {"ec": [1.4] * n, "ph": [6.0] * n, "water_temp": [19.0] * n, "flow_lpm": [180.0] * n},
            # 난방 6시간(72칸) 켜짐, 관수 3회(1칸씩)
            "actuator": {"heater": [1.0] * 72 + [0.0] * 216,
                         "irr_zone1": [0.0, 1.0, 0.0] * 3 + [0.0] * 279},
            "dosing": {"a": [2.0] * 10},
            "vent": {"shade": [0.0] * 144 + [100.0] * 36 + [0.0] * 108, "roof": [20.0] * n},
        }
        data["presence"] = {"p1_present": [1.0] * 6 + [0.5] * 2 + [0.0] * 280}
        return {f: v for f, v in data.get(meas, {}).items() if f in fields}

    def alarms(self, start, stop, zone):
        return {} if self.empty else {"warning": 2}


@pytest.fixture
def client(tmp_path):
    app = create_app(str(tmp_path / "s.db"))
    app.state.journal_reader = FakeReader()
    return TestClient(app)


def post(c, **kw):
    r = c.post("/api/journal", json=kw)
    assert r.status_code == 201, r.text
    return r.json()


def test_pesticide_amount_and_safe_harvest_date(client):
    e = post(client, **PEST)
    assert e["amount"] == 50.0                    # 100 L × 1000 ÷ 2000
    assert e["safe_harvest_date"] == "2026-11-17"
    assert e["warnings"] == []
    phi = client.get("/api/journal-phi", params={"zone": "zone1", "date": "2026-11-12"}).json()
    assert phi[0]["safe_harvest_date"] == "2026-11-17"
    assert client.get("/api/journal-phi", params={"zone": "zone1", "date": "2026-11-17"}).json() == []


def test_required_fields_rejected(client):
    r = client.post("/api/journal", json={**PEST, "dilution": None, "worker": ""})
    assert r.status_code == 422 and "희석배수" in r.json()["detail"] and "작업자" in r.json()["detail"]


def test_harvest_before_phi_is_saved_with_warning(client):
    post(client, **PEST)
    h = post(client, date="2026-11-14", zone="zone1", kind="harvest", crop="상추", qty_kg=120)
    assert any("안전사용기준 위반" in w for w in h["warnings"])
    assert h["lot"] == "20261114-zone1-1"          # 로트 자동 부여
    ok = post(client, date="2026-11-17", zone="zone1", kind="harvest", crop="상추", qty_kg=100)
    assert ok["warnings"] == []
    other = post(client, date="2026-11-14", zone="zone2", kind="harvest", crop="상추", qty_kg=50)
    assert other["warnings"] == []                 # 다른 구역 살포는 무관


def test_max_uses_counts_from_last_planting(client):
    post(client, date="2026-10-01", zone="zone1", kind="planting", crop="상추")
    post(client, **{**PEST, "date": "2026-10-05"})
    post(client, **{**PEST, "date": "2026-10-12"})
    third = post(client, **{**PEST, "date": "2026-10-20"})
    assert any("최대 2회 초과" in w for w in third["warnings"])
    post(client, date="2026-11-01", zone="zone1", kind="planting", crop="상추")   # 새 작기
    fresh = post(client, **{**PEST, "date": "2026-11-05"})
    assert not any("초과" in w for w in fresh["warnings"])


def test_unregistered_pesticide_hygiene_and_shipping_lot(client):
    e = post(client, **{**PEST, "registered": False, "protective": False})
    assert any("등록 약제가 아님" in w for w in e["warnings"]) and any("보호구" in w for w in e["warnings"])
    h = post(client, date="2026-11-03", zone="zone1", kind="hygiene", worker="박", hand_wash=True, toilet=False)
    assert h["warnings"] == ["위생 점검 미흡: 화장실 청결"]
    s = post(client, date="2026-11-04", zone="zone1", kind="shipping", qty_kg=10, destination="공판장",
             lot="없는로트")
    assert any("수확 기록이 없음" in w for w in s["warnings"])


def test_update_delete_and_list_filter(client):
    e = post(client, date="2026-11-03", zone="zone1", kind="work", work_type="청소·소독")
    r = client.put(f"/api/journal/{e['id']}", json={**e, "memo": "온실 바닥 소독"})
    assert r.status_code == 200 and r.json()["memo"] == "온실 바닥 소독"
    assert len(client.get("/api/journal", params={"start": "2026-11-03", "end": "2026-11-03"}).json()) == 1
    assert client.get("/api/journal", params={"kind": "harvest"}).json() == []
    assert client.delete(f"/api/journal/{e['id']}").status_code == 204
    assert client.delete(f"/api/journal/{e['id']}").status_code == 404
    assert client.get("/api/crop").status_code == 200          # 일반 설정 경로는 그대로


def test_daily_summary_from_measurements(client):
    s = client.get("/api/journal-summary", params={"date": "2026-11-10", "zone": "zone1"}).json()
    assert s["has_data"]
    assert s["temp"]["min"] == 15.0 and 24.9 <= s["temp"]["max"] <= 25.0
    assert s["on_hours"]["난방"] == 6.0
    assert s["irrigation_count"]["irr_zone1"] == 3
    assert s["rain_mm"] == 3.5 and s["wind_max"] == 9.5
    assert s["alarms"] == {"warning": 2}
    assert s["shade_hours"] == 3.0 and s["roof_mean"]["mean"] == 20
    assert s["presence_min"] == {"출입구": 35}          # 5분 칸 6개 + 절반 2개 = 35분
    # 지난 날짜는 저장해 두고 다시 계산하지 않음
    client.app.state.journal_reader = FakeReader(empty=True)
    again = client.get("/api/journal-summary", params={"date": "2026-11-10", "zone": "zone1"}).json()
    assert again["temp"] == s["temp"]


def test_summary_without_influx_does_not_break(tmp_path, monkeypatch):
    monkeypatch.delenv("INFLUX_URL", raising=False)
    store = jr.JournalStore(str(tmp_path / "j.db"))
    s = jr.daily_summary(store, "2026-11-10", "zone1")
    assert not s["has_data"] and "INFLUX_URL" in s["error"]
    s = jr.daily_summary(store, "2026-11-10", "zone1", FakeReader(empty=True))
    assert not s["has_data"] and store.get_daily("2026-11-10", "zone1") is None


def test_csv_export_for_excel(client):
    post(client, **PEST)
    post(client, date="2026-11-17", zone="zone1", kind="harvest", crop="상추", qty_kg=100)
    r = client.get("/api/journal-export.csv", params={"start": "2026-11-10", "end": "2026-11-17", "zone": "zone1"})
    assert r.status_code == 200 and "attachment" in r.headers["content-disposition"]
    text = r.content.decode("utf-8")
    assert text.startswith("﻿날짜,구분")       # 엑셀 한글 깨짐 방지 BOM
    harvest_row = next(x for x in text.splitlines() if ",수확," in x)
    assert ",예," not in harvest_row                # 등록 약제·보호구 칸은 농약 기록에만
    assert "테스트수화제" in text and "2026-11-17" in text and "[자동 기록]" in text
    assert client.get("/api/journal-export.csv", params={"start": "2026-11-17", "end": "2026-11-10"}).status_code == 422


def test_xlsx_gap_forms(client):
    import io

    from openpyxl import load_workbook
    client.put("/api/journal-farm", json={"farm_name": "시험농장", "gap_no": "GAP-0000", "bogus": "x"})
    assert client.get("/api/journal-farm").json()["farm_name"] == "시험농장"
    post(client, date="2026-11-01", zone="zone1", kind="planting", crop="상추", variety="적축면", plants=1000)
    post(client, **PEST)                                                  # 수확 가능일 11-17
    post(client, date="2026-11-14", zone="zone1", kind="harvest", crop="상추", qty_kg=120)   # 위반
    post(client, date="2026-11-15", zone="zone1", kind="shipping", lot="20261114-zone1-1", qty_kg=100,
         destination="공판장")
    post(client, date="2026-11-15", zone="zone1", kind="hygiene", worker="박", tools_clean=False)
    r = client.get("/api/journal-export.xlsx", params={"start": "2026-11-01", "end": "2026-11-17", "zone": "zone1"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("application/vnd.openxml")
    wb = load_workbook(io.BytesIO(r.content))
    assert wb.sheetnames == ["표지", "영농일지", "농약", "비료", "양액조성", "정식", "수확출하", "위생", "용수검사", "교육",
                             "작업관찰", "환경자동기록"]
    assert "시험농장" in wb["농약"]["A2"].value and "GAP-0000" in wb["농약"]["A2"].value
    daily = [row[0] for row in wb["영농일지"].iter_rows(min_row=4, values_only=True) if row[0]]
    assert daily[0] == "2026-11-01" and "2026-11-17" in daily             # 기록 없는 날도 한 줄씩
    pest = list(wb["농약"].iter_rows(min_row=4, max_row=4, values_only=True))[0]
    assert pest[5] == "테스트수화제" and pest[17] == "2026-11-14" and pest[18] == "부적합"
    hv = list(wb["수확출하"].iter_rows(min_row=4, max_row=4, values_only=True))[0]
    assert hv[0] == "20261114-zone1-1" and hv[7] == "공판장" and hv[9] == 20 and hv[10] == "부적합"
    hy = list(wb["위생"].iter_rows(min_row=4, max_row=4, values_only=True))[0]
    assert hy[7] == "X"
    env = list(wb["환경자동기록"].iter_rows(min_row=4, max_row=4, values_only=True))[0]
    assert env[1] == 15.0 and env[16] == 6.0                             # 가짜 측정값: 실내 최저·난방 시간
    assert wb["농약"].page_setup.orientation == "landscape"


WATER = {"date": "2026-06-20", "zone": "zone1", "kind": "water_test", "water_source": "지하수",
         "water_use": "양액·관수", "test_org": "○○검사기관", "report_no": "R-1", "result": "적합", "worker": "김"}


def test_water_test_next_due_and_failed_result(client):
    e = post(client, **WATER)
    assert e["next_due"] == "2026-12-20" and e["warnings"] == []       # 기본 6개월
    assert e["test_items"] == "수질검사"                                  # 항목 기본값
    assert post(client, **{**WATER, "date": "2026-01-31", "interval_months": 1})["next_due"] == "2026-02-28"
    bad = post(client, **{**WATER, "date": "2026-03-01", "water_use": "세척", "result": "부적합"})
    assert any("용수 검사 부적합" in w for w in bad["warnings"])
    r = client.post("/api/journal", json={**WATER, "result": ""})
    assert r.status_code == 422 and "검사 결과" in r.json()["detail"]


def test_training_attendees(client):
    e = post(client, date="2026-03-02", zone="zone1", kind="training", topic="위생 관리", hours=1,
             attendees="김농부, 이작업\n박인턴")
    assert e["attendee_list"] == ["김농부", "이작업", "박인턴"] and e["attendee_count"] == 3
    assert client.post("/api/journal", json={"date": "2026-03-02", "kind": "training", "topic": "x"}).status_code == 422


def test_reminders_for_water_test_and_training(client):
    rem = lambda d: client.get("/api/journal-reminders", params={"zone": "zone1", "date": d}).json()  # noqa: E731
    texts = [r["text"] for r in rem("2026-12-01")]
    assert any("용수 검사 기록이 없습니다" in t for t in texts) and any("교육 기록이 없습니다" in t for t in texts)
    post(client, **WATER)                                                 # 다음 검사 2026-12-20
    post(client, date="2026-01-10", zone="zone1", kind="training", topic="위생 관리", attendees="김")
    r = rem("2025-12-25")                                                 # 교육은 아직 전 → 기록 없음
    assert any("교육 기록이 없습니다" in x["text"] for x in r)
    r = rem("2026-12-01")
    assert {x["level"] for x in r} == {"soon"}                            # 검사 12-20, 교육 2027-01-10 곧
    r = rem("2027-01-15")
    assert [x["level"] for x in r] == ["overdue", "overdue"]
    post(client, **{**WATER, "date": "2027-01-12", "result": "부적합"})
    assert any("부적합" in x["text"] for x in rem("2027-01-15"))
    post(client, **{**WATER, "date": "2027-01-14"})                     # 재검사 적합 → 해소
    assert not any("용수" in x["text"] for x in rem("2027-01-15"))


def test_xlsx_water_and_training_sheets_include_prior_records(client):
    import io

    from openpyxl import load_workbook
    post(client, **WATER)                                                 # 기간 전 검사
    post(client, date="2026-11-05", zone="zone1", kind="training", topic="농약 안전 사용", instructor="농업기술센터",
         hours=2, attendees="김농부, 이작업")
    r = client.get("/api/journal-export.xlsx", params={"start": "2026-11-01", "end": "2026-11-10", "zone": "zone1"})
    wb = load_workbook(io.BytesIO(r.content))
    w = list(wb["용수검사"].iter_rows(min_row=4, max_row=4, values_only=True))[0]
    assert w[0] == "2026-06-20" and w[9] == "적합" and w[10] == "2026-12-20" and "기간 전" in w[11]
    rows = list(wb["교육"].iter_rows(min_row=4, max_row=5, values_only=True))
    assert rows[0][2] == "농약 안전 사용" and rows[0][6] == "김농부" and rows[1][6] == "이작업" and rows[1][0] is None


def test_xlsx_recipe_sheet_uses_active_recipe(client):
    import io

    from openpyxl import load_workbook

    def sheet_text(params):
        r = client.get("/api/journal-export.xlsx", params=params)
        ws = load_workbook(io.BytesIO(r.content))["양액조성"]
        return "\n".join(str(c) for row in ws.iter_rows(values_only=True) for c in row if c is not None)

    # 작업장이 없으면 등록된 처방(기본 2개) 전부
    t = sheet_text({"start": "2026-11-01", "end": "2026-11-02", "zone": "zone1"})
    assert "엔시 표준 처방" in t and "상추 NFT" in t and "Ca(NO3)2·4H2O" in t and "원액 조제일" in t
    # 작업장 + 작물(상추 → 엔시 1/2) 연결 → 그 처방만, 사용 중 표시
    crop = next(c for c in client.get("/api/crop").json() if c["name"] == "상추")
    client.post("/api/greenhouse", json={"name": "1동", "zone": "zone1", "length_m": 50, "width_m": 8,
                                         "eave_height_m": 3, "ridge_height_m": 5, "gutters": 20,
                                         "gutter_length_m": 12, "plant_spacing_cm": 20, "tank_volume_l": 1000,
                                         "active_crop_id": crop["id"]})
    today = jr.today_kst()                                          # 작업장은 오늘 등록 → 오늘이 든 기간
    t = sheet_text({"start": today, "end": today, "zone": "zone1"})
    assert "상추 NFT (엔시 1/2)  (사용 중)" in t and "엔시 표준 처방" not in t
    assert "472.3" in t                                            # 질산칼슘 g/1,000 L
