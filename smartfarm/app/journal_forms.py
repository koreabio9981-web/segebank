"""영농일지 → GAP 기록 양식 엑셀(.xlsx) 통합 문서.

시트 구성 (인쇄: A4 가로, 너비 1쪽 맞춤, 제목줄 반복, 쪽 번호, 작성·확인 서명란)
  0. 표지              농장 정보, 기록 기간, 시트별 기록 건수, 점검 경고 수
  1. 영농일지(일별)     날짜마다 한 줄: 날씨·실내 환경·양액(자동) + 그날 작업 요약(입력) + 특이사항
  2. 농약 사용 기록부   살포일·약제·성분·희석배수·약량·안전사용기준·작기 내 사용 횟수·살포자·보호구
                        + 살포 뒤 첫 수확일과 안전사용기준 준수 여부(적합/부적합)
  3. 비료·양액 원료     사용일·제품·용도·사용량·제조번호
  3-1. 양액 조성표      기간 중 구역에서 실제로 쓴 처방 (변경 이력 기준 — 바뀌었으면 버전마다 한 쪽, 사용 기간·바뀐 값 표시): 목표 성분(다량 mmol/L·미량 mg/L)과 계산 결과, 비료 g/1,000 L,
                        A·B 원액 탱크 kg, 이온 균형, 예상 EC + 원액 조제 기록 빈칸 (작업장이 없으면 등록된 처방 전부)
  4. 정식(파종) 기록    정식일·작물·품종·주수·묘 출처
  5. 수확·출하 기록부   수확 로트별 수확량 → 출하일·출하처·출하량, 잔량 (이력 추적)
  6. 위생 점검표        점검일·점검자·6개 항목 O/X·조치 내용
  7. 용수 검사 기록     수원·용도별 검사일·검사기관·성적서 번호·항목·판정·다음 검사일
                        (기간 전 마지막 검사도 "유효 검사"로 함께 표시 — 6개월 주기 검사는 기간 밖에 있기 쉬움)
  8. 교육 기록         교육일·주제·강사·시간 + 참석자별 서명란 (기간 전 마지막 교육도 표시)
  9. 작업·관찰 기록     청소·소독·정비 / 생육·병해충 관찰
 10. 환경 자동 기록     제어 시스템이 측정한 하루 요약 전체

양식은 GAP 심사에서 일반적으로 확인하는 항목을 기준으로 만든 것이다.
인증기관마다 지정 서식이 있을 수 있으므로 심사 전에 확인할 것.
"""
from __future__ import annotations

import io
from datetime import date as Date
from datetime import timedelta

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

GREEN, SOFT, WARN = "2F7D55", "E3F1E9", "FBEEE5"
THIN = Side(style="thin", color="9AA8A1")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
HEAD_FONT = Font(bold=True, color="FFFFFF", size=10)
HEAD_FILL = PatternFill("solid", fgColor=GREEN)
WARN_FILL = PatternFill("solid", fgColor=WARN)
WRAP = Alignment(wrap_text=True, vertical="center")
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)

FARM_FIELDS = [("farm_name", "농장명"), ("owner", "대표자"), ("address", "주소"), ("phone", "연락처"),
               ("gap_no", "GAP 인증번호"), ("cert_body", "인증기관"), ("area", "재배 면적"),
               ("crops", "재배 품목")]


def ox(v) -> str:
    return "" if v is None else ("O" if v else "X")


def n(v, nd=1):
    if v is None or v == "":
        return None
    return round(float(v), nd)


class Sheet:
    """제목·부제·머리글·표·서명란을 가진 양식 시트."""

    def __init__(self, wb: Workbook, title: str, heading: str, cols: list[tuple[str, float]], farm: dict,
                 period: str, first: bool = False):
        self.ws = wb.active if first else wb.create_sheet()
        ws = self.ws
        ws.title = title
        last = get_column_letter(len(cols))
        ws.merge_cells(f"A1:{last}1")
        ws["A1"] = heading
        ws["A1"].font = Font(bold=True, size=15)
        ws["A1"].alignment = CENTER
        ws.row_dimensions[1].height = 30
        ws.merge_cells(f"A2:{last}2")
        ws["A2"] = (f"농장명: {farm.get('farm_name') or '':<12}  GAP 인증번호: {farm.get('gap_no') or '':<14}  "
                    f"기간: {period}")
        ws["A2"].font = Font(size=10, color="5F6F68")
        for i, (h, w) in enumerate(cols, 1):
            c = ws.cell(row=3, column=i, value=h)
            c.font, c.fill, c.alignment, c.border = HEAD_FONT, HEAD_FILL, CENTER, BOX
            ws.column_dimensions[get_column_letter(i)].width = w
        ws.row_dimensions[3].height = 42
        ws.freeze_panes = "A4"
        ws.print_title_rows = "3:3"
        ws.page_setup.orientation = "landscape"
        ws.page_setup.paperSize = ws.PAPERSIZE_A4
        ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.print_options.horizontalCentered = True
        ws.page_margins.left = ws.page_margins.right = 0.4
        ws.oddFooter.center.text = "&P / &N 쪽"
        self.ncols = len(cols)
        self.row = 4

    def add(self, values: list, warn: bool = False, height: float | None = None) -> None:
        for i, v in enumerate(values, 1):
            c = self.ws.cell(row=self.row, column=i, value=v)
            c.border, c.alignment = BOX, WRAP
            c.font = Font(size=10)
            if warn:
                c.fill = WARN_FILL
        if height:
            self.ws.row_dimensions[self.row].height = height
        self.row += 1

    def blank_rows(self, k: int) -> None:
        """손으로 적을 빈 줄 (인쇄해서 현장 기록용)."""
        for _ in range(k):
            self.add([""] * self.ncols, height=22)

    def finish(self, empty_note: str = "기록 없음", blanks: int = 3) -> None:
        if self.row == 4:
            self.add([empty_note] + [""] * (self.ncols - 1))
        self.blank_rows(blanks)
        r = self.row + 1
        self.ws.cell(row=r, column=1, value="작성자:                    (서명)").font = Font(size=10)
        self.ws.cell(row=r, column=max(2, self.ncols - 2),
                     value="확인자(대표):                    (서명)").font = Font(size=10)


def entry_text(e: dict) -> str:
    k = e["kind"]
    t = {
        "planting": f"정식 {e.get('crop', '')} {e.get('variety', '')} {e.get('plants') or ''}주",
        "harvest": f"수확 {e.get('crop', '')} {e.get('qty_kg')}kg (로트 {e.get('lot')})",
        "shipping": f"출하 {e.get('qty_kg')}kg → {e.get('destination', '')}",
        "pesticide": f"농약 {e.get('product')} {int(e.get('dilution') or 0)}배 {e.get('water_l')}L ({e.get('target')})",
        "fertilizer": f"비료 {e.get('product')} {e.get('amount_kg')}kg",
        "work": f"{e.get('work_type')}",
        "hygiene": "위생 점검",
        "observation": f"관찰 {e.get('target')} {e.get('severity') or ''}",
        "water_test": f"용수 검사 {e.get('water_source')} {e.get('water_use') or ''} — {e.get('result')}",
        "training": f"교육 {e.get('topic')} ({len(e.get('attendee_list') or [])}명)",
    }[k].strip()
    return t + (f" — {e['memo']}" if e.get("memo") else "")


MACRO_NAMES = {"NO3": "질산태 질소 NO₃⁻", "NH4": "암모늄태 질소 NH₄⁺", "H2PO4": "인산 H₂PO₄⁻", "K": "칼륨 K⁺",
               "Ca": "칼슘 Ca²⁺", "Mg": "마그네슘 Mg²⁺", "SO4": "황산 SO₄²⁻"}
MICRO_NAMES = {"Fe": "철 Fe", "B": "붕소 B", "Mn": "망간 Mn", "Zn": "아연 Zn", "Cu": "구리 Cu", "Mo": "몰리브덴 Mo"}


def recipe_sheet(wb: Workbook, farm: dict, period: str, recipes: list[dict]) -> None:
    """recipes: [{"recipe": 처방, "result": calc_recipe 결과, "crop": 작물|None, "greenhouse": 작업장|None,
                  "valid_from"/"valid_to": 사용 기간(None = 기간 끝까지), "changes": [이전 버전 대비 바뀐 값]}]"""
    ws = wb.create_sheet("양액조성")
    widths = [24, 14, 14, 14, 14, 30]
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.page_setup.orientation = "portrait"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.print_options.horizontalCentered = True
    ws.oddFooter.center.text = "&P / &N 쪽"
    r = 1

    def title(text, size=15):
        nonlocal r
        ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
        c = ws.cell(row=r, column=1, value=text)
        c.font, c.alignment = Font(bold=True, size=size), CENTER if size >= 15 else WRAP
        ws.row_dimensions[r].height = 28 if size >= 15 else 20
        r += 1

    def head(*cols):
        nonlocal r
        for i, h in enumerate(cols, 1):
            c = ws.cell(row=r, column=i, value=h)
            c.font, c.fill, c.alignment, c.border = HEAD_FONT, HEAD_FILL, CENTER, BOX
        r += 1

    def row(*vals, warn=False, bold=False):
        nonlocal r
        for i, v in enumerate(vals, 1):
            c = ws.cell(row=r, column=i, value=v)
            c.border, c.alignment = BOX, WRAP
            c.font = Font(size=10, bold=bold)
            if warn:
                c.fill = WARN_FILL
        r += 1

    title("양액 조성표")
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
    ws.cell(row=r, column=1, value=f"농장명: {farm.get('farm_name') or ''}   GAP 인증번호: {farm.get('gap_no') or ''}   "
                                   f"기간: {period}").font = Font(size=10, color="5F6F68")
    r += 2
    if not recipes:
        row("등록된 양액 처방 없음 — 설정 화면 '양액 조성' 탭에서 등록하세요")
    for k, item in enumerate(recipes):
        rc, res, crop, gh = item["recipe"], item["result"] or {}, item.get("crop"), item.get("greenhouse")
        if k:
            r += 1
            ws.row_breaks.append(__import__("openpyxl").worksheet.pagebreak.Break(id=r - 1))
        vf, vt = item.get("valid_from"), item.get("valid_to")
        tag = "" if not gh else ("  (사용 중)" if vt is None else "  (이전 처방)")
        title(f"■ {rc['name']}{tag}", size=12)
        info = []
        if gh:
            since = "이력 기록 이전부터" if (vf or "").startswith("1970") else (vf or "").replace("T", " ")[:16]
            until = "현재(기간 끝)까지" if vt is None else vt.replace("T", " ")[:16] + " 까지"
            info.append(("사용 기간", f"{since} ~ {until}"))
            if item.get("changes"):
                info.append(("이전 대비 변경", ", ".join(item["changes"])))
        info += [("작업장·구역", f"{gh['name']} ({gh['zone']})" if gh else "-"),
                ("작물·품종", f"{crop['name']} {crop.get('variety') or ''}".strip() if crop else "-"),
                ("목표 EC / pH", f"{crop['ec_target']} dS/m / {crop['ph_target']}" if crop else "-"),
                ("예상 EC (원수 포함)", f"{res.get('ec_estimate', '-')} dS/m  (원수 EC {rc.get('water_ec')})"),
                ("원액 배율 · 탱크", f"{rc['stock_factor']:g}배 · A/B 각 {rc['stock_tank_l']:g} L"),
                ("이온 균형 (meq/L)", f"양이온 {res.get('cation_meq', '-')} / 음이온 {res.get('anion_meq', '-')}")]
        for a, b in info:
            ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
            row(a, b, bold=False)
            ws.cell(row=r - 1, column=1).fill = PatternFill("solid", fgColor=SOFT)
            ws.cell(row=r - 1, column=1).font = Font(size=10, bold=True)
        r += 1
        head("다량원소", "목표 mmol/L", "계산 mmol/L", "차이", "", "비고")
        ach, diff = res.get("achieved") or {}, res.get("diff") or {}
        for el, nm in MACRO_NAMES.items():
            d = diff.get(el)
            row(nm, rc.get(el), ach.get(el), d, "", "", warn=bool(d) and abs(d) >= 0.2)
        r += 1
        head("미량원소", "목표 mg/L", "", "", "", "")
        for el, nm in MICRO_NAMES.items():
            if rc.get(el):
                row(nm, rc.get(el), "", "", "", "")
        r += 1
        head("비료", "g / 1,000 L", "A 탱크 kg", "B 탱크 kg", "합계 kg", "비고")
        st = res.get("stock") or {}
        for f, g in (res.get("g_per_1000l") or {}).items():
            a, b = (st.get("A") or {}).get(f), (st.get("B") or {}).get(f)
            note = "A·B 나눠 넣음" if a and b else ""
            row(f, g, a, b, round((a or 0) + (b or 0), 3), note)
        for w in res.get("warnings") or []:
            ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
            row("⚠ " + w, warn=True)
        if rc.get("note"):
            ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=6)
            row("비고: " + rc["note"])
        r += 1
        head("원액 조제일", "탱크(A/B)", "물량 L", "조제자", "확인", "비고 (제조번호 등)")
        for _ in range(4):
            for i in range(1, 7):
                ws.cell(row=r, column=i).border = BOX
            ws.row_dimensions[r].height = 22
            r += 1
    r += 1
    for t in ("※ 비료 무게는 7종 기준 비료(Ca(NO3)2·4H2O 등)로 계산한 값입니다. 농업용 제품은 조성이 달라 무게가 다를 수 있습니다.",
              "※ 예상 EC는 경험식입니다. 조제 후 실측 EC·pH를 기록하고 처방을 보정하세요."):
        ws.cell(row=r, column=1, value=t).font = Font(size=9)
        r += 1
    ws.cell(row=r + 1, column=1, value="작성자:                    (서명)").font = Font(size=10)
    ws.cell(row=r + 1, column=5, value="확인자(대표):            (서명)").font = Font(size=10)


def build_workbook(entries: list[dict], summaries: dict[str, dict], farm: dict, start: str, end: str,
                   zone: str | None, prior: list[dict] | None = None,
                   recipes: list[dict] | None = None) -> bytes:
    """entries: 기간 내 기록 (zone 필터 적용), summaries: 날짜 → 자동 요약,
    prior: 기간 시작 전 수원·용도별 마지막 용수 검사와 마지막 교육 (유효 기록 확인용)."""
    prior = prior or []
    period = f"{start} ~ {end}" + (f"  구역: {zone}" if zone else "  구역: 전체")
    wb = Workbook()
    by = lambda k: [e for e in entries if e["kind"] == k]  # noqa: E731
    d0, d1 = Date.fromisoformat(start), Date.fromisoformat(end)
    days = [(d0 + timedelta(days=i)).isoformat() for i in range((d1 - d0).days + 1)]

    # 0. 표지 -------------------------------------------------------------
    cover = wb.active
    cover.title = "표지"
    cover.merge_cells("A1:D1")
    cover["A1"] = "GAP 영농 기록부"
    cover["A1"].font = Font(bold=True, size=20)
    cover["A1"].alignment = CENTER
    cover.row_dimensions[1].height = 44
    cover.column_dimensions["A"].width, cover.column_dimensions["B"].width = 18, 40
    cover.column_dimensions["C"].width, cover.column_dimensions["D"].width = 18, 14
    r = 3
    for key, label in FARM_FIELDS + [("_period", "기록 기간"), ("_zone", "구역")]:
        v = {"_period": f"{start} ~ {end}", "_zone": zone or "전체"}.get(key, farm.get(key, ""))
        a, b = cover.cell(row=r, column=1, value=label), cover.cell(row=r, column=2, value=v)
        a.font, a.fill, a.border, b.border = Font(bold=True), PatternFill("solid", fgColor=SOFT), BOX, BOX
        r += 1
    r += 1
    sheets = [("영농일지(일별)", len(days)), ("농약 사용 기록부", len(by("pesticide"))),
              ("비료·양액 원료 사용", len(by("fertilizer"))),
              ("양액 조성표", len(recipes or [])), ("정식 기록", len(by("planting"))),
              ("수확·출하 기록부", len(by("harvest")) + len(by("shipping"))), ("위생 점검표", len(by("hygiene"))),
              ("용수 검사 기록", len(by("water_test"))), ("교육 기록", len(by("training"))),
              ("작업·관찰 기록", len(by("work")) + len(by("observation"))),
              ("환경 자동 기록", sum(1 for d in days if summaries.get(d, {}).get("has_data")))]
    for i, h in enumerate(["시트", "기록 건수"], 1):
        c = cover.cell(row=r, column=i, value=h)
        c.font, c.fill, c.border = HEAD_FONT, HEAD_FILL, BOX
    r += 1
    n_warn = sum(len(e.get("warnings") or []) for e in entries)
    for name, cnt in sheets:
        for i, v in enumerate([name, cnt], 1):
            cover.cell(row=r, column=i, value=v).border = BOX
        r += 1
    c = cover.cell(row=r, column=1, value="점검 경고 합계")
    c.font, c.border = Font(bold=True), BOX
    c = cover.cell(row=r, column=2, value=f"{n_warn}건")
    c.border = BOX
    if n_warn:
        c.fill = WARN_FILL
    r += 2
    cover.cell(row=r, column=1, value="※ 점검 경고가 있는 줄은 각 시트에서 주황색으로 표시됩니다.").font = Font(size=9)
    cover.cell(row=r + 1, column=1, value="※ 인증기관 지정 서식이 있으면 그 서식을 우선합니다.").font = Font(size=9)
    cover.cell(row=r + 3, column=1, value="작성자:                    (서명)")
    cover.cell(row=r + 3, column=3, value="확인자:              (서명)")
    cover.page_setup.paperSize = cover.PAPERSIZE_A4
    cover.page_setup.fitToWidth, cover.page_setup.fitToHeight = 1, 1
    cover.sheet_properties.pageSetUpPr.fitToPage = True
    cover.print_area = f"A1:D{r + 3}"

    # 1. 영농일지(일별) ----------------------------------------------------
    s = Sheet(wb, "영농일지", "영농일지 (일별)", [
        ("날짜", 11), ("외기\n최저~최고 ℃", 11), ("강우\nmm", 7), ("일사\nJ/cm²", 8), ("실내 온도\n최저~최고 ℃", 12),
        ("습도\n평균 %", 8), ("EC / pH\n평균", 10), ("작업 내용", 46), ("작업자", 12), ("특이사항·점검 경고", 34),
        ("확인", 7)], farm, period)
    for d in days:
        sm = summaries.get(d) or {}
        es = [e for e in entries if e["date"] == d]
        rng = lambda x, nd=1: f"{n(x['min'], nd)} ~ {n(x['max'], nd)}" if x else ""  # noqa: E731
        warns = [w for e in es for w in (e.get("warnings") or [])]
        alarms = sm.get("alarms") or {}
        notes = warns + ([f"알람 긴급 {alarms['critical']}건"] if alarms.get("critical") else [])
        s.add([d, rng(sm.get("t_out")), sm.get("rain_mm"), n(sm.get("solar_j_cm2"), 0), rng(sm.get("temp")),
               (sm.get("rh") or {}).get("mean"),
               f"{(sm.get('ec') or {}).get('mean', '')} / {(sm.get('ph') or {}).get('mean', '')}" if sm.get("ec") else "",
               "\n".join(entry_text(e) for e in es), ", ".join(sorted({e["worker"] for e in es if e.get("worker")})),
               "\n".join(notes), ""], warn=bool(warns), height=max(22, 15 * max(len(es), len(notes), 1)))
    s.finish(blanks=0)

    # 2. 농약 사용 기록부 --------------------------------------------------
    harvests = by("harvest")
    s = Sheet(wb, "농약", "농약 사용 기록부", [
        ("연번", 5), ("살포일", 11), ("구역", 7), ("작물", 8), ("대상 병해충", 12), ("약제명(상표)", 16),
        ("성분명", 14), ("희석\n배수", 7), ("물량\nL", 7), ("약량\nmL·g", 8), ("면적\n㎡", 8),
        ("수확 전\n사용일", 7), ("수확\n가능일", 11), ("사용 횟수\n(작기/최대)", 9), ("등록\n약제", 6),
        ("살포자", 9), ("보호구", 6), ("살포 후\n첫 수확일", 11), ("안전사용\n기준", 8), ("비고", 18)], farm, period)
    for i, e in enumerate(by("pesticide"), 1):
        same = [p for p in by("pesticide") if p["zone"] == e["zone"] and p["product"] == e["product"]]
        plants = [x["date"] for x in by("planting") if x["zone"] == e["zone"] and x["date"] <= e["date"]]
        crop_start = max(plants, default="0000-00-00")
        cnt = sum(1 for p in same if crop_start <= p["date"] <= e["date"])
        first_h = min((h["date"] for h in harvests if h["zone"] == e["zone"] and h["date"] >= e["date"]
                       and (not e.get("crop") or not h.get("crop") or h["crop"] == e["crop"])), default=None)
        ok = None if first_h is None else ("적합" if first_h >= (e.get("safe_harvest_date") or "") else "부적합")
        s.add([i, e["date"], e["zone"], e.get("crop"), e.get("target"), e.get("product"), e.get("ingredient"),
               e.get("dilution"), e.get("water_l"), e.get("amount"), e.get("area_m2"), e.get("phi_days"),
               e.get("safe_harvest_date"), f"{cnt}/{e.get('max_uses') or '-'}", ox(e.get("registered")),
               e.get("worker"), ox(e.get("protective")), first_h or "수확 전", ok or "",
               "\n".join(filter(None, [e.get("memo")] + (e.get("warnings") or [])))],
              warn=bool(e.get("warnings")) or ok == "부적합")
    s.finish("기간 내 농약 사용 없음")

    # 3. 비료·양액 원료 ----------------------------------------------------
    s = Sheet(wb, "비료", "비료·양액 원료 사용 기록부", [
        ("연번", 5), ("사용일", 11), ("구역", 7), ("제품명", 22), ("용도", 14), ("사용량 kg", 10),
        ("제조번호(로트)", 16), ("작업자", 10), ("비고", 30)], farm, period)
    for i, e in enumerate(by("fertilizer"), 1):
        s.add([i, e["date"], e["zone"], e.get("product"), e.get("target"), e.get("amount_kg"), e.get("lot"),
               e.get("worker"), e.get("memo")])
    s.finish("기간 내 비료 사용 기록 없음")

    # 3-1. 양액 조성표 -----------------------------------------------------
    recipe_sheet(wb, farm, period, recipes or [])

    # 4. 정식 기록 ---------------------------------------------------------
    s = Sheet(wb, "정식", "정식(파종) 기록", [
        ("연번", 5), ("정식일", 11), ("구역", 7), ("작물", 10), ("품종", 14), ("주수", 9),
        ("종자·묘 출처", 22), ("작업자", 10), ("비고", 30)], farm, period)
    for i, e in enumerate(by("planting"), 1):
        s.add([i, e["date"], e["zone"], e.get("crop"), e.get("variety"), e.get("plants"), e.get("seedling_source"),
               e.get("worker"), e.get("memo")])
    s.finish()

    # 5. 수확·출하 기록부 (로트 추적) --------------------------------------
    s = Sheet(wb, "수확출하", "수확·출하 기록부 (이력 추적)", [
        ("수확 로트", 18), ("수확일", 11), ("구역", 7), ("작물", 8), ("수확량 kg", 9), ("수확자", 9),
        ("출하일", 11), ("출하처", 18), ("출하량 kg", 9), ("잔량 kg", 8), ("안전사용기준", 10), ("비고", 30)],
        farm, period)
    ships = by("shipping")
    for h in harvests:
        mine = [x for x in ships if x.get("lot") == h["lot"]]
        left = round((h.get("qty_kg") or 0) - sum(x.get("qty_kg") or 0 for x in mine), 1)
        bad = any("안전사용기준" in w for w in h.get("warnings") or [])
        rows = mine or [None]
        for j, x in enumerate(rows):
            first = j == 0
            s.add([h["lot"] if first else "", h["date"] if first else "", h["zone"] if first else "",
                   h.get("crop") if first else "", h.get("qty_kg") if first else "",
                   h.get("worker") if first else "",
                   x["date"] if x else "", x.get("destination") if x else "", x.get("qty_kg") if x else "",
                   left if j == len(rows) - 1 else "", ("부적합" if bad else "적합") if first else "",
                   "\n".join(filter(None, [h.get("memo")] + (h.get("warnings") or []))) if first else
                   (x.get("memo") if x else "")], warn=bad)
    for x in ships:
        if x.get("lot") not in {h["lot"] for h in harvests}:
            s.add([x.get("lot") or "(로트 없음)", "", x["zone"], "", "", "", x["date"], x.get("destination"),
                   x.get("qty_kg"), "", "", "수확 기록 없는 출하 — " + (x.get("memo") or "")], warn=True)
    s.finish()

    # 6. 위생 점검표 -------------------------------------------------------
    s = Sheet(wb, "위생", "작업자 위생 점검표", [
        ("점검일", 11), ("구역", 7), ("점검자", 10), ("손 씻기", 7), ("작업복·\n위생모", 8), ("화장실\n청결", 7),
        ("용수\n상태", 7), ("도구·용기\n세척", 8), ("작업자\n건강", 7), ("조치 내용", 36), ("확인", 7)], farm, period)
    for e in by("hygiene"):
        s.add([e["date"], e["zone"], e.get("worker"), ox(e.get("hand_wash")), ox(e.get("clothing")),
               ox(e.get("toilet")), ox(e.get("water_ok")), ox(e.get("tools_clean")), ox(e.get("health_ok")),
               e.get("memo"), ""], warn=bool(e.get("warnings")))
    s.finish("기간 내 위생 점검 기록 없음", blanks=5)

    # 7. 용수 검사 ---------------------------------------------------------
    s = Sheet(wb, "용수검사", "용수 수질 검사 기록", [
        ("검사일\n(채수일)", 11), ("구역", 7), ("수원", 10), ("용도", 11), ("채수 지점", 14), ("채수자", 9),
        ("검사기관", 16), ("성적서 번호", 14), ("검사 항목", 28), ("판정", 7), ("다음\n검사일", 11),
        ("비고·조치", 26)], farm, period)
    for e in [x for x in prior if x["kind"] == "water_test"] + by("water_test"):
        before = e["date"] < start
        bad = e.get("result") == "부적합"
        s.add([e["date"], e["zone"], e.get("water_source"), e.get("water_use"), e.get("sample_point"),
               e.get("worker"), e.get("test_org"), e.get("report_no"), e.get("test_items"), e.get("result"),
               e.get("next_due"), "\n".join(filter(None, ["(기간 전 검사 — 유효 기록)" if before else "", e.get("memo")]
                                                + (e.get("warnings") or [])))], warn=bad)
    s.finish("용수 검사 기록 없음 — 검사 성적서 등록 필요", blanks=2)
    r = s.row + 3
    s.ws.cell(row=r, column=1, value="※ 검사 성적서 원본(사본)을 이 기록부 뒤에 붙여 보관하세요. "
              "검사 주기·항목은 인증기관 기준을 확인하세요.").font = Font(size=9)

    # 8. 교육 기록 ---------------------------------------------------------
    s = Sheet(wb, "교육", "작업자 교육 기록", [
        ("교육일", 11), ("구역", 7), ("교육 주제", 18), ("강사·교육기관", 18), ("시간\nh", 6), ("내용 요약", 34),
        ("참석자", 12), ("서명", 14)], farm, period)
    for e in [x for x in prior if x["kind"] == "training"] + by("training"):
        names = e.get("attendee_list") or [""]
        memo = ("(기간 전 교육) " if e["date"] < start else "") + (e.get("memo") or "")
        for j, nm in enumerate(names):
            first = j == 0
            s.add([e["date"] if first else "", e["zone"] if first else "", e.get("topic") if first else "",
                   e.get("instructor") if first else "", e.get("hours") if first else "",
                   memo if first else "", nm, ""], height=24)
    s.finish("교육 기록 없음", blanks=4)

    # 9. 작업·관찰 ---------------------------------------------------------
    s = Sheet(wb, "작업관찰", "작업·관찰 기록", [
        ("날짜", 11), ("구역", 7), ("구분", 8), ("작업 종류 / 관찰 대상", 22), ("정도", 6), ("작업자", 10),
        ("내용", 50)], farm, period)
    for e in [x for x in entries if x["kind"] in ("work", "observation")]:
        s.add([e["date"], e["zone"], e["kind_name"], e.get("work_type") or e.get("target"), e.get("severity"),
               e.get("worker"), e.get("memo")])
    s.finish()

    # 10. 환경 자동 기록 ----------------------------------------------------
    s = Sheet(wb, "환경자동기록", "환경 자동 기록 (제어 시스템 측정)", [
        ("날짜", 11), ("실내 최저\n℃", 8), ("실내 평균\n℃", 8), ("실내 최고\n℃", 8), ("습도 평균\n%", 8),
        ("외기 최저\n℃", 8), ("외기 최고\n℃", 8), ("일사 적산\nJ/cm²", 9), ("실내 광량\nmol/m²", 9),
        ("강우\nmm", 7), ("적설\ncm", 7), ("최대 풍속\nm/s", 8), ("EC\n평균", 7), ("pH\n평균", 7),
        ("수온\n최저", 7), ("수온\n최고", 7), ("난방\nh", 6), ("냉방\nh", 6), ("포그\nh", 6), ("NFT 순환\nh", 7),
        ("차광\nh", 6), ("관수\n회", 6), ("알람\n긴급", 6), ("알람\n주의", 6)], farm, period)
    for d in days:
        sm = summaries.get(d) or {}
        if not sm.get("has_data"):
            continue
        g = lambda k, f: (sm.get(k) or {}).get(f)  # noqa: E731
        h = sm.get("on_hours") or {}
        a = sm.get("alarms") or {}
        s.add([d, g("temp", "min"), g("temp", "mean"), g("temp", "max"), g("rh", "mean"), g("t_out", "min"),
               g("t_out", "max"), sm.get("solar_j_cm2"), sm.get("dli"), sm.get("rain_mm"), sm.get("snow_cm"),
               sm.get("wind_max"), g("ec", "mean"), g("ph", "mean"), g("water_temp", "min"), g("water_temp", "max"),
               h.get("난방"), h.get("냉방"), h.get("포그"), h.get("NFT 순환"), sm.get("shade_hours"),
               sum((sm.get("irrigation_count") or {}).values()), a.get("critical", 0), a.get("warning", 0)],
              warn=bool(a.get("critical")))
    s.finish("측정 기록 없음 (InfluxDB 연결 확인)", blanks=0)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
