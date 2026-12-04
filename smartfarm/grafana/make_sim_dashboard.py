"""'장비 제어 시뮬레이션' Grafana 대시보드 JSON 생성.

    python grafana/make_sim_dashboard.py   → grafana/dashboards/equipment.json
패널을 고칠 때는 JSON 대신 이 파일을 수정하고 다시 실행한다.
"""
from __future__ import annotations

import json
from pathlib import Path

DS = {"type": "influxdb", "uid": "influxdb"}
OUT = Path(__file__).parent / "dashboards" / "equipment.json"

# 장비 이름(한글)과 켜졌을 때 색
DEVICES = {
    "heater": ("난방기", "#F2495C"),
    "fan": ("배기팬", "#5794F2"),
    "cooler": ("냉방기", "#73BFB8"),
    "fog": ("포그", "#B877D9"),
    "roof_open": ("천창 열림", "#FADE2A"),
    "roof_close": ("천창 닫힘", "#C4A000"),
    "side_a_open": ("북측창 열림", "#FFB357"),
    "side_a_close": ("북측창 닫힘", "#C77700"),
    "side_b_open": ("남측창 열림", "#FF7383"),
    "side_b_close": ("남측창 닫힘", "#C4162A"),
    "shade_deploy": ("차광 펼침", "#A352CC"),
    "shade_retract": ("차광 걷음", "#6E3A8C"),
    "irr_zone1": ("육묘 관수1", "#37B4A8"),
    "irr_zone2": ("육묘 관수2", "#1F7A72"),
    "circulation": ("순환펌프", "#73BF69"),
    "refill_valve": ("원수 보충", "#8AB8FF"),
    "chiller": ("양액 칠러", "#4FC1E9"),
    "water_heater": ("양액 히터", "#FF9830"),
}
NAMES = {
    "temp": "실내 온도", "t_out": "외기 온도", "heat_on": "난방 켜짐 설정", "fan_on": "배기팬 켜짐 설정", "vent_on": "천창 열림 시작",
    "roof": "천창 개도", "side_a": "북측창 개도", "side_b": "남측창 개도", "wind": "풍속", "rain": "비",
    "wind_dir_avg": "풍향(10분 평균)", "rain_rate": "강우 강도", "rain_day": "오늘 누적 우량", "snow_cm": "적설",
    "dli": "실내 누적광량 DLI", "ppfd_in": "실내 광량(광센서)", "ppfd_open": "차광 없을 때 광량",
    "shade": "차광커튼 펼침", "transmission": "투과율",
    "cool_on": "냉방 켜짐 설정", "hd": "포차 HD", "hd_fog_on": "포그 켜짐 HD", "hd_humid_on": "제습 환기 HD",
    "rh": "실내 습도", "rh_out": "외기 습도", "solar": "일사량", "ec": "EC", "ec_target": "EC 목표",
    "level_pct": "탱크 수위", "ph": "pH", "ph_target": "pH 목표", "water_temp": "양액 수온",
    "flow_lpm": "순환 유량", "flow_min": "유량 알람 기준", "a": "A/B 원액(초)", "acid": "산(초)",
    "dilute": "원수 희석(초)",
}


def q(meas: str, fields: list[str], fn: str = "mean") -> str:
    f = " or ".join(f'r._field == "{x}"' for x in fields)
    return (f'from(bucket: "smartfarm") |> range(start: v.timeRangeStart, stop: v.timeRangeStop)'
            f' |> filter(fn: (r) => r._measurement == "{meas}" and ({f}))'
            f' |> aggregateWindow(every: v.windowPeriod, fn: {fn}, createEmpty: false)'
            f' |> keep(columns: ["_time", "_value", "_field"])')


def target(ref: str, meas: str, fields: list[str], fn: str = "mean") -> dict:
    return {"refId": ref, "datasource": DS, "query": q(meas, fields, fn)}


def rename(name: str, display: str, **props) -> dict:
    p = [{"id": "displayName", "value": display}]
    for k, v in props.items():
        p.append({"id": k.replace("__", "."), "value": v})
    return {"matcher": {"id": "byName", "options": name}, "properties": p}


DASH = {"custom.lineStyle": {"fill": "dash", "dash": [10, 6]}}


def setpoint(name: str, color: str) -> dict:
    o = rename(name, NAMES[name], color={"mode": "fixed", "fixedColor": color}, custom__lineWidth=1)
    o["properties"].append({"id": "custom.lineStyle", "value": {"fill": "dash", "dash": [10, 6]}})
    return o


def color(name: str, c: str, **props) -> dict:
    return rename(name, NAMES.get(name, name), color={"mode": "fixed", "fixedColor": c}, **props)


panels: list[dict] = []
_id = [0]


def add(p: dict) -> None:
    _id[0] += 1
    p["id"] = _id[0]
    p.setdefault("datasource", DS)
    panels.append(p)


def timeseries(title, x, y, w, h, targets, overrides, unit="none", desc=""):
    add({"type": "timeseries", "title": title, "description": desc,
         "gridPos": {"x": x, "y": y, "w": w, "h": h}, "targets": targets,
         "fieldConfig": {"defaults": {"unit": unit, "custom": {"lineWidth": 2, "fillOpacity": 0,
                                                              "lineInterpolation": "smooth"}},
                         "overrides": overrides},
         "options": {"legend": {"displayMode": "list", "placement": "bottom"},
                     "tooltip": {"mode": "multi", "sort": "none"}}})


def device_mapping(on_color: str) -> list[dict]:
    return [{"type": "range", "options": {"from": -1, "to": 0.5, "result": {"text": "OFF", "color": "#2c3235"}}},
            {"type": "range", "options": {"from": 0.5, "to": 2, "result": {"text": "ON", "color": on_color}}}]


def device_thresholds(on_color: str) -> dict:
    return {"mode": "absolute", "steps": [{"color": "#2c3235", "value": None}, {"color": on_color, "value": 0.5}]}


def timeline(title, x, y, w, h, devices, desc=""):
    add({"type": "state-timeline", "title": title, "description": desc,
         "gridPos": {"x": x, "y": y, "w": w, "h": h},
         "targets": [target("A", "actuator", devices, "max")],
         "fieldConfig": {"defaults": {"color": {"mode": "thresholds"},
                                      "thresholds": {"mode": "absolute", "steps": [{"color": "#2c3235", "value": None}]},
                                      "custom": {"fillOpacity": 85, "lineWidth": 0}},
                         "overrides": [{"matcher": {"id": "byName", "options": d},
                                        "properties": [{"id": "displayName", "value": DEVICES[d][0]},
                                                       {"id": "mappings", "value": device_mapping(DEVICES[d][1])},
                                                       {"id": "thresholds", "value": device_thresholds(DEVICES[d][1])}]}
                                       for d in devices]},
         "options": {"showValue": "never", "mergeValues": True, "rowHeight": 0.85, "alignValue": "center",
                     "legend": {"showLegend": False}, "tooltip": {"mode": "single"}}})


# ---- 1. 장비 현재 상태 램프 ------------------------------------------------
add({"type": "stat", "title": "장비 현재 상태", "gridPos": {"x": 0, "y": 0, "w": 24, "h": 4},
     "targets": [{"refId": "A", "datasource": DS, "query":
                  'from(bucket: "smartfarm") |> range(start: -1h) |> filter(fn: (r) => r._measurement == "actuator")'
                  ' |> last() |> keep(columns: ["_time", "_value", "_field"])'}],
     "fieldConfig": {"defaults": {"color": {"mode": "thresholds"},
                                  "thresholds": {"mode": "absolute", "steps": [{"color": "#2c3235", "value": None}]}},
                     "overrides": [{"matcher": {"id": "byName", "options": d},
                                    "properties": [{"id": "displayName", "value": n},
                                                   {"id": "mappings", "value": device_mapping(c)}]}
                                   for d, (n, c) in DEVICES.items()]},
     "options": {"colorMode": "background", "graphMode": "none", "textMode": "value_and_name",
                 "justifyMode": "center", "orientation": "vertical", "wideLayout": True,
                 "reduceOptions": {"calcs": ["lastNotNull"], "fields": "", "values": False}}})

# ---- 2. 온도 제어 + 환경 장비 타임라인 ---------------------------------------
timeseries("온도 제어 — 실내·외기 온도와 설정값", 0, 4, 24, 9,
           [target("A", "climate", ["temp"]), target("B", "weather", ["t_out"]),
            target("C", "setpoint", ["heat_on", "vent_on", "fan_on", "cool_on"])],
           [color("temp", "#FADE2A", custom__lineWidth=3), color("t_out", "#8e8e8e"),
            setpoint("heat_on", "#F2495C"), setpoint("vent_on", "#FFB357"), setpoint("fan_on", "#5794F2"),
            setpoint("cool_on", "#73BFB8")],
           "celsius", "점선은 작물 설정값. 실내 온도가 점선을 넘을 때 아래 장비가 켜지는지 확인")
timeline("환경 장비 동작", 0, 13, 24, 9,
         ["heater", "roof_open", "roof_close", "side_a_open", "side_a_close", "side_b_open", "side_b_close",
          "shade_deploy", "shade_retract", "fan", "cooler", "fog"],
         "색 막대 = 켜진 구간. 위 온도 그래프와 시간축이 같습니다")
timeseries("천창·측창 개도 — 비·강풍·강설이면 닫힘, 바람 받는 측창만 제한", 0, 22, 24, 6,
           [target("A", "vent", ["roof", "side_a", "side_b"]), target("B", "weather", ["wind", "rain"], "max")],
           [color("roof", "#FADE2A", custom__lineWidth=3, unit="percent"),
            color("side_a", "#FFB357", custom__lineWidth=2, unit="percent"),
            color("side_b", "#FF7383", custom__lineWidth=2, unit="percent"),
            color("wind", "#8e8e8e", unit="velocityms", custom__axisPlacement="right", custom__axisLabel="풍속 m/s"),
            color("rain", "#5794F2", custom__drawStyle="bars", custom__fillOpacity=40,
                  custom__axisPlacement="hidden", max=1)],
           "percent", "온도가 '천창 열림 시작'을 넘으면 천창 → 측창 순으로 열림. 파란 막대 = 비, 풍속 10 m/s 이상이면 모두 닫힘")

# ---- 2-1. 외부 기상대 -----------------------------------------------------
timeseries("외부 기상대 — 풍속·풍향", 0, 28, 8, 8,
           [target("A", "weather", ["wind"], "max"), target("B", "weather", ["wind_dir_avg"], "last")],
           [color("wind", "#8e8e8e", custom__lineWidth=2, unit="velocityms"),
            color("wind_dir_avg", "#5794F2", unit="degree", custom__axisPlacement="right", min=0, max=360,
                  custom__drawStyle="points", custom__pointSize=4, custom__axisLabel="풍향 ° (0 북·90 동·180 남·270 서)")],
           "velocityms", "풍향 = 바람이 불어오는 방향. 바람 받는 쪽 측창·천창을 먼저 닫습니다")
timeseries("강우·적설", 8, 28, 8, 8,
           [target("A", "weather", ["rain_rate", "rain_day", "snow_cm"], "max")],
           [color("rain_rate", "#5794F2", unit="mm/h", custom__drawStyle="bars", custom__fillOpacity=50),
            color("rain_day", "#8AB8FF", unit="mm"),
            color("snow_cm", "#E0E0E0", unit="cm", custom__axisPlacement="right", custom__lineWidth=3,
                  custom__axisLabel="적설 cm")],
           "none", "우량계(누적 카운터)로 강우 강도·오늘 누적 계산. 적설 5 cm 주의, 15 cm 긴급(설정값)")
timeseries("일사 · 실내 누적광량(DLI)", 16, 28, 8, 8,
           [target("A", "weather", ["solar"]), target("B", "weather", ["dli"], "max")],
           [color("solar", "#FF9830", unit="W/m²", custom__fillOpacity=15),
            color("dli", "#73BF69", unit="none", custom__axisPlacement="right", custom__lineWidth=3,
                  custom__axisLabel="DLI mol/m²/일")],
           "none", "DLI = 하루 동안 작물이 받은 빛의 양 (상추 참고 12~17 mol/m²/일, 품종별 확인 필요). 자정에 0")
timeseries("차광커튼 · 실내 광량 — 강한 빛·고온이면 펼침", 0, 36, 24, 7,
           [target("A", "weather", ["ppfd_in", "ppfd_open"]), target("B", "vent", ["shade"])],
           [color("ppfd_in", "#FADE2A", custom__lineWidth=2, unit="none"),
            color("ppfd_open", "#8e8e8e", unit="none"),
            color("shade", "#A352CC", unit="percent", custom__axisPlacement="right", custom__fillOpacity=20,
                  custom__lineWidth=2, custom__axisLabel="펼침 %", max=100, min=0)],
           "none", "광량 단위 µmol/m²/s. 회색(차광 없을 때 광량)이 900 이상이면 펼침, 650 이하면 걷음. 노란 선 = 실내 광센서 실측")

# ---- 3. 습도 -------------------------------------------------------------
timeseries("습도 제어 — 포차(HD)와 포그·제습 기준", 0, 43, 12, 8,
           [target("A", "climate", ["hd"]), target("B", "setpoint", ["hd_fog_on", "hd_humid_on"])],
           [color("hd", "#73BF69", custom__lineWidth=3), setpoint("hd_fog_on", "#B877D9"),
            setpoint("hd_humid_on", "#5794F2")],
           "none", "HD(g/m³)가 포그 기준 이상이면 포그, 제습 기준 이하이면 환기(저온이면 난방 제습)")
timeseries("상대습도 · 일사량", 12, 43, 12, 8,
           [target("A", "climate", ["rh"]), target("B", "weather", ["rh_out", "solar"])],
           [color("rh", "#5794F2", custom__lineWidth=3), color("rh_out", "#8e8e8e"),
            color("solar", "#FF9830", unit="W/m²", custom__axisPlacement="right", custom__fillOpacity=15,
                  custom__axisLabel="일사량 W/m²")],
           "percent")

# ---- 4. NFT 양액 -----------------------------------------------------------
timeline("양액·관수 장비 동작 — 밤에는 순환 15분/정지 15분", 0, 51, 24, 6,
         ["circulation", "refill_valve", "chiller", "water_heater", "irr_zone1", "irr_zone2"])
timeseries("탱크 수위 · EC — 보충 후 희석 → A/B 원액 투입", 0, 57, 12, 8,
           [target("A", "nutrient", ["ec"]), target("B", "setpoint", ["ec_target"]),
            target("C", "nutrient", ["level_pct"])],
           [color("ec", "#73BF69", custom__lineWidth=3), setpoint("ec_target", "#73BF69"),
            color("level_pct", "#8AB8FF", unit="percent", custom__axisPlacement="right",
                  custom__fillOpacity=12, custom__axisLabel="수위 %")],
           "none", "수위가 60%에 닿으면 원수 보충 → EC 하락 → 교반 대기 후 A/B 투입")
timeseries("pH · 양액 수온", 12, 57, 12, 8,
           [target("A", "nutrient", ["ph"]), target("B", "setpoint", ["ph_target"]),
            target("C", "nutrient", ["water_temp"])],
           [color("ph", "#B877D9", custom__lineWidth=3), setpoint("ph_target", "#B877D9"),
            color("water_temp", "#FF9830", unit="celsius", custom__axisPlacement="right", custom__axisLabel="수온 ℃")])
add({"type": "timeseries", "title": "원액·산 투입 이벤트 (펌프 동작 초)",
     "gridPos": {"x": 0, "y": 65, "w": 12, "h": 7},
     "targets": [target("A", "dosing", ["a", "acid", "dilute"], "sum")],
     "fieldConfig": {"defaults": {"unit": "s", "custom": {"drawStyle": "bars", "fillOpacity": 80, "lineWidth": 1}},
                     "overrides": [color("a", "#73BF69"), color("acid", "#B877D9"), color("dilute", "#8AB8FF")]},
     "options": {"legend": {"displayMode": "list", "placement": "bottom"}, "tooltip": {"mode": "multi"}}})
timeseries("순환 유량 — 기준 미달 시 긴급 알람", 12, 65, 12, 7,
           [target("A", "nutrient", ["flow_lpm"], "min"), target("B", "setpoint", ["flow_min"])],
           [color("flow_lpm", "#73BF69", custom__lineWidth=2), setpoint("flow_min", "#F2495C")],
           "none", "시뮬레이션은 30시간째에 15분간 배관 막힘(유량 저하)을 일부러 넣습니다")

# ---- 5. 알람 -------------------------------------------------------------
add({"type": "table", "title": "알람 기록 (긴급 = 즉시 현장 확인)", "gridPos": {"x": 0, "y": 72, "w": 24, "h": 9},
     "targets": [{"refId": "A", "datasource": DS, "query":
                  'from(bucket: "smartfarm") |> range(start: v.timeRangeStart, stop: v.timeRangeStop)'
                  ' |> filter(fn: (r) => r._measurement == "alarm") |> group()'
                  ' |> keep(columns: ["_time", "level", "kind", "_value"])'
                  ' |> sort(columns: ["_time"], desc: true) |> limit(n: 200)'}],
     "fieldConfig": {"defaults": {}, "overrides": [
         rename("_time", "시각"), rename("_value", "내용"), rename("kind", "구분"),
         {"matcher": {"id": "byName", "options": "level"},
          "properties": [{"id": "displayName", "value": "등급"},
                         {"id": "custom.cellOptions", "value": {"type": "color-background"}},
                         {"id": "mappings", "value": [{"type": "value", "options": {
                             "critical": {"text": "긴급", "color": "red"},
                             "warning": {"text": "주의", "color": "orange"}}}]},
                         {"id": "custom.width", "value": 90}]}]},
     "options": {"showHeader": True, "cellHeight": "sm"}})

dashboard = {"uid": "smartfarm-equipment", "title": "장비 제어 시뮬레이션", "tags": ["smartfarm", "simulation"],
             "schemaVersion": 39, "version": 5, "refresh": "10s", "timezone": "Asia/Seoul",
             "time": {"from": "now-48h", "to": "now"}, "panels": panels}

if __name__ == "__main__":
    OUT.write_text(json.dumps(dashboard, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{OUT} ({len(panels)}개 패널)")
