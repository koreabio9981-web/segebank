from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

PTS = 3
# (구분, 품목, 규격·사양, 지점당, 공통, 단위, 단가 하한, 단가 상한, 비고)
ITEMS = [
 ("센서", "레이더 모듈 RD-03D", "Ai-Thinker, 24 GHz FMCW, 다중 표적 3명, UART 256000 bps, 5 V", 1, 1, "개", 8000, 15000, "공통 1 = 예비. KC 전파인증 여부 확인"),
 ("중계기", "ATmega2560 보드", "Mega 2560 PRO(Embed) 소형 38×55 mm 또는 Mega 2560 R3, 16 MHz, 하드웨어 UART 4개", 1, 1, "개", 15000, 30000, "공통 1 = 예비. Serial1 레이더 · Serial2 RS485 · Serial3 추가 센서"),
 ("중계기", "레벨 변환 모듈", "5 V ↔ 3.3 V 양방향 2채널 이상(BSS138 계열)", 1, 0, "개", 1000, 2000, "레이더 UART 는 3.3 V — Mega(5 V) TX 를 그대로 물리면 레이더 손상"),
 ("중계기", "RS485 변환 모듈", "MAX485(5 V) 계열, 송수신 자동 전환형", 1, 0, "개", 2000, 4000, "Mega 와 같은 5 V — 레벨 변환 불필요"),
 ("전원", "DC-DC 강압 모듈", "입력 24 V → 출력 5 V, 2 A 이상", 1, 0, "개", 3000, 6000, "Mega 5V 핀·레이더에 직접 공급(보드 VIN 레귤레이터는 24 V 입력 불가)"),
 ("전원", "퓨즈 단자대", "DIN 레일형, 1 A 유리관 퓨즈 포함", 1, 1, "개", 2000, 4000, "공통 1 = 제어반 쪽 분기용"),
 ("함체", "방수 함체", "IP65, ABS 또는 PC, 약 200×150×75 mm(PRO 소형 보드면 150×110×70), 앞면 플라스틱", 1, 0, "개", 10000, 20000, "금속 함체 금지(전파 차단)"),
 ("함체", "방수 통기 마개", "M12, 결로 방지용 벤트", 1, 0, "개", 2000, 4000, ""),
 ("함체", "케이블 그랜드", "PG7~PG9, 방수형", 2, 0, "개", 500, 1000, ""),
 ("함체", "설치 브래킷·파이프 클램프", "온실 파이프 Ø25~32 mm용, 스테인리스 밴드", 1, 0, "조", 3000, 6000, "레이더 높이 약 1.5~2 m, 통로 쪽으로 약간 아래로"),
 ("배선", "RS485 통신 케이블", "2P 쌍꼬임 차폐(0.5 sq 이상)", 30, 0, "m", 800, 1500, "지점당 30 m 가정 — 실측 후 조정"),
 ("배선", "전원 케이블", "2C 0.75 sq 이상(VCTF)", 30, 0, "m", 500, 1000, "통신 케이블과 함께 포설"),
 ("배선", "단자·소모품", "페룰 단자, 열수축 튜브, 케이블 타이, 점퍼선", 1, 0, "식", 3000, 5000, ""),
 ("공통", "USB-직렬 변환기", "CH340 또는 CP2102, 3.3/5 V", 0, 1, "개", 4000, 8000, "PC에서 레이더 설정 프로그램 사용·점검용"),
 ("공통", "RS485 종단 저항", "120 Ω", 0, 1, "개", 500, 1000, "버스 끝이 바뀌는 경우에만"),
]
OPTION = [
 ("선택", "정지 감지 레이더 LD2410C", "24 GHz, 정지한 사람 감지(거리만)", "작업 통로 — 앉아서 일하는 사람 감지 보완", 1, "개", 5000, 8000),
 ("선택", "현장 경광등·부저", "24 V DC, 적색 점멸 + 부저", "측창 통로 — 사람 감지 중 장비 동작 시 현장 경고", 1, "개", 15000, 30000),
 ("선택", "얇은 플라스틱 레이더 창", "PC 판 1~2 mm", "함체 앞면이 두꺼울 때 창 가공용", 1, "개", 2000, 4000),
]
LOC = [("P1", "출입구", "출입·체류 기록, 야간 침입", "출입문 안쪽 상단, 통로 방향"),
       ("P2", "측창 모터 앞 통로", "자동 장비 근처 사람 알림·일시정지", "측창 구동부에서 2 m 이상 떨어진 기둥, 팬·커튼이 정면에 오지 않게"),
       ("P3", "약제 창고·육묘장", "농약 살포 후 출입 경고, 야간 침입", "출입문을 바라보게")]

G, SOFT, WARN = "1F5C3A", "E3F1E5", "FDF0E3"
th = Side(style="thin", color="9AA8A1"); box = Border(left=th, right=th, top=th, bottom=th)
hf, hfill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor=G)
wrap = Alignment(wrap_text=True, vertical="center"); ctr = Alignment(horizontal="center", vertical="center", wrap_text=True)

def setup(ws, title, sub, cols, landscape=True):
    last = get_column_letter(len(cols))
    ws.merge_cells(f"A1:{last}1"); ws["A1"] = title; ws["A1"].font = Font(bold=True, size=15); ws.row_dimensions[1].height = 28
    ws.merge_cells(f"A2:{last}2"); ws["A2"] = sub; ws["A2"].font = Font(size=10, color="56665C")
    for i, (h, w) in enumerate(cols, 1):
        c = ws.cell(row=3, column=i, value=h); c.font, c.fill, c.alignment, c.border = hf, hfill, ctr, box
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[3].height = 30; ws.freeze_panes = "A4"; ws.print_title_rows = "3:3"
    ws.page_setup.orientation = "landscape" if landscape else "portrait"; ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0; ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.oddFooter.center.text = "&P / &N 쪽"

def put(ws, r, vals, fmt=None, fill=None, bold=False):
    for i, v in enumerate(vals, 1):
        c = ws.cell(row=r, column=i, value=v); c.border, c.alignment = box, wrap; c.font = Font(size=10, bold=bold)
        if fmt and i in fmt: c.number_format = fmt[i]
        if fill: c.fill = PatternFill("solid", fgColor=fill)

wb = Workbook()
ws = wb.active; ws.title = "품목리스트"
setup(ws, "RD-03D 사람 감지 시범 설치 품목 리스트", f"설치 {PTS}곳(출입구·측창 통로·약제 창고) 기준 · 단가는 추정값으로 구매 전 견적 확인 필요 · 작성 2026-12-05",
      [("번호", 5), ("구분", 8), ("품목", 22), ("규격·사양", 40), ("지점당", 7), ("공통·예비", 8), ("총 수량", 7), ("단위", 5),
       ("단가 하한(원)", 13), ("단가 상한(원)", 13), ("금액 하한(원)", 14), ("금액 상한(원)", 14), ("비고", 38)])
r = 4
money = {9: "#,##0", 10: "#,##0", 11: "#,##0", 12: "#,##0"}
for n, (cat, name, spec, per, com, unit, lo, hi, note) in enumerate(ITEMS, 1):
    put(ws, r, [n, cat, name, spec, per, com, None, unit, lo, hi, None, None, note], money)
    ws.cell(row=r, column=7, value=f"=E{r}*{PTS}+F{r}")
    ws.cell(row=r, column=11, value=f"=G{r}*I{r}"); ws.cell(row=r, column=12, value=f"=G{r}*J{r}")
    r += 1
first, lastr = 4, r - 1
put(ws, r, ["", "", "자재 합계", "", "", "", "", "", "", "", None, None, "부가세·배송비 별도"], money, SOFT, True)
ws.cell(row=r, column=11, value=f"=SUM(K{first}:K{lastr})"); ws.cell(row=r, column=12, value=f"=SUM(L{first}:L{lastr})")
tot = r; r += 1
put(ws, r, ["", "", "설치 인건비(참고)", "배선 포설·함체 설치·시험, 1곳당 약 반나절 가정", "", "", PTS, "곳", 50000, 100000, None, None, "자가 설치 시 제외. 지역·업체별 상이 — 견적 확인"], money, None)
ws.cell(row=r, column=11, value=f"=G{r}*I{r}"); ws.cell(row=r, column=12, value=f"=G{r}*J{r}"); lab = r; r += 1
put(ws, r, ["", "", "총계(자재+인건비)", "", "", "", "", "", "", "", None, None, ""], money, SOFT, True)
ws.cell(row=r, column=11, value=f"=K{tot}+K{lab}"); ws.cell(row=r, column=12, value=f"=L{tot}+L{lab}")
r += 2
for t in ["※ 단가는 국내 온라인 부품 판매가 수준의 대략값입니다(변동 큼). 구매 전 견적으로 확인하세요.",
          "※ RD-03D 는 산업용·안전 인증 제품이 아닙니다. 비상정지·리밋 스위치를 대신하지 않고 '알림·일시정지 보조'로만 씁니다.",
          "※ 제어반 24 V 전원 용량 여유(지점당 약 2~3 W)와 RS485 버스의 빈 주소(예: 7번)를 확인하세요."]:
    ws.cell(row=r, column=1, value=t).font = Font(size=9); r += 1

# 지점별
w2 = wb.create_sheet("설치 위치")
setup(w2, "설치 위치와 용도", "위치는 현장 확인 후 조정", [("지점", 6), ("위치", 18), ("용도", 34), ("설치 방법", 46), ("레이더 1·Mega 1·레벨변환 1·RS485 1·DC-DC 1·함체 1", 30), ("배선 길이(실측)", 14)])
r = 4
for p in LOC:
    put(w2, r, list(p) + ["각 1", ""]); w2.row_dimensions[r].height = 34; r += 1
r += 1
for t in ["※ 레이더 정면 8 m 안에 배기팬·차광커튼·펄럭이는 비닐이 오지 않게 합니다(잘못된 감지 원인).",
          "※ 레이더끼리 서로 마주 보지 않게 설치합니다(전파 간섭).",
          "※ ATmega2560 은 레이더 바로 옆(배선 30 cm 이내)에 두고, 제어반까지는 RS485 로 보냅니다. 레이더 256000 bps 는 16 MHz 에서 오차 약 -2.3 % → 실물 통신 시험 필수."]:
    w2.cell(row=r, column=1, value=t).font = Font(size=9); r += 1

# 선택
w3 = wb.create_sheet("선택 품목")
setup(w3, "선택 품목 (필요할 때 추가)", "시범 결과를 보고 결정", [("구분", 7), ("품목", 24), ("규격·사양", 32), ("용도", 40), ("수량", 6), ("단위", 5), ("단가 하한(원)", 11), ("단가 상한(원)", 11)])
r = 4
for o in OPTION:
    put(w3, r, list(o), {7: "#,##0", 8: "#,##0"}); r += 1

import os
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "RD-03D_pilot_BOM.xlsx")
wb.save(out)
# 계산값 출력 (확인용)
lo = sum((p * PTS + c) * l for _, _, _, p, c, _, l, _, _ in ITEMS); hi = sum((p * PTS + c) * h for _, _, _, p, c, _, _, h, _ in ITEMS)
print(lo, hi, lo + PTS * 50000, hi + PTS * 100000)
for _, name, _, p, c, u, l, h, _ in ITEMS: print(name, p * PTS + c, u)
