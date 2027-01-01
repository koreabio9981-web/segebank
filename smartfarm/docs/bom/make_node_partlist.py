"""사람 감지 노드(ATmega2560 + RD-03D) 조립용 파트 리스트 엑셀 생성.

    python docs/bom/make_node_partlist.py   → docs/bom/RD-03D_node_partlist.xlsx

품목 리스트(RD-03D_pilot_BOM.xlsx)가 '구매 단위'라면, 이 파일은 노드 1대를 조립하는 '부품 단위' 목록이다
(부품 기호 · 규격 · 연결 위치 · 배선표 · 조립·점검 순서). 회로 기준: firmware/README.md.
단가는 국내 유통가 대략값(2026년, 부가세 별도) — 구매 전 확인.
"""
from __future__ import annotations

import os

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

NODES = 3        # 출입구 · 측창 통로 · 약제창고
HERE = os.path.dirname(os.path.abspath(__file__))

# (구분, 기호, 부품, 규격, 노드당, 예비, 단가 하한, 단가 상한, 연결·용도)
PARTS = [
 ("전원", "J1", "플러그형 단자대", "5.08 mm 피치 5P (+24V · 0V · A · B · SH), 수+암 세트", 1, 1, 800, 1500, "제어반 케이블 입력. 뽑아서 노드 교체 가능"),
 ("전원", "F1", "리셋 퓨즈(PTC)", "60 V 0.5 A 유지 (MF-R050 급)", 1, 2, 200, 500, "+24V 직후 — 단락 시 차단 후 자동 복귀"),
 ("전원", "D1", "역전압 보호 다이오드", "쇼트키 SS34 (40 V 3 A)", 1, 2, 100, 300, "F1 뒤 직렬 — 극성 반대로 물려도 보호"),
 ("전원", "TVS1", "과전압 보호 소자", "TVS SMBJ33A (단방향 33 V)", 1, 2, 200, 500, "+24V–0V 사이 — 서지 흡수"),
 ("전원", "C1", "전해 콘덴서", "470 µF 35 V 이상", 1, 1, 200, 400, "DC-DC 입력 (긴 배선 전압 흔들림 완화)"),
 ("전원", "U1", "DC-DC 강압 모듈", "입력 ~36 V → 출력 5.0 V 2 A (고정 5 V형 권장)", 1, 1, 3000, 6000, "가변형이면 출력 5.0 V 로 맞춘 뒤 나사 고정(록타이트)"),
 ("전원", "C2", "전해 콘덴서", "220 µF 10 V 이상", 1, 1, 100, 300, "5 V 출력 — 레이더 송신 순간 전류 보완"),
 ("MCU", "U2", "ATmega2560 보드", "Mega 2560 PRO(Embed) 38×55 mm, CH340 USB", 1, 1, 15000, 30000, "5V 핀으로 전원 공급 (VIN 사용 안 함)"),
 ("MCU", "D2", "상태 LED (외부)", "Ø5 mm 녹색 + 패널 홀더", 1, 1, 300, 800, "13번 핀 — 사람 있음 켜짐 / 레이더 이상 빠른 깜빡임"),
 ("MCU", "R2", "저항", "1 kΩ 1/4 W", 1, 5, 20, 50, "D2 전류 제한"),
 ("센서", "M1", "레이더 모듈 RD-03D", "Ai-Thinker 24 GHz, 5 V, UART 3.3 V", 1, 1, 8000, 15000, "함체 앞면(플라스틱) 안쪽, 안테나 면이 통로 쪽"),
 ("센서", "J2", "레이더 연결 케이블", "모듈 핀 규격에 맞는 4선 (5V·GND·TX·RX), 20 cm 이내", 1, 1, 500, 1500, "레이더 핀 피치는 실물로 확인"),
 ("인터페이스", "U3", "레벨 변환 모듈", "BSS138 양방향 4채널 (LV 3.3 V / HV 5 V)", 1, 1, 1000, 2000, "레이더 TX·RX ↔ Serial1"),
 ("인터페이스", "U5", "3.3 V 레귤레이터", "AMS1117-3.3 모듈 또는 보드 3V3 핀", 1, 1, 500, 1000, "U3 의 LV 기준 전압 (보드 3V3 핀 용량이 작으면 사용)"),
 ("인터페이스", "U4", "RS485 모듈", "MAX485 5 V, 송수신 자동 전환형", 1, 1, 2000, 4000, "Serial2 ↔ 버스 A·B"),
 ("인터페이스", "TVS2", "RS485 서지 보호", "SM712 (A·B 용 TVS)", 1, 2, 300, 800, "J1 의 A·B 바로 뒤"),
 ("인터페이스", "R1·JP1", "종단 저항 + 점퍼", "120 Ω 1/4 W + 2핀 헤더·점퍼", 1, 1, 100, 300, "버스 맨 끝 노드만 점퍼 연결 (모듈에 내장돼 있으면 제거·해제)"),
 ("기구", "PCB1", "만능 기판", "양면 70×90 mm, 2.54 mm", 1, 1, 1000, 2000, "모듈은 핀 소켓에 꽂아 교체 가능하게"),
 ("기구", "—", "핀 소켓·헤더", "2.54 mm 암·수 1×40 각 1줄", 1, 0, 800, 1500, "U1·U2·U3·U4·U5 장착용"),
 ("기구", "—", "나일론 스페이서·나사", "M3 × 10 mm, 암수 + 나사 세트", 8, 0, 100, 200, "기판·레이더 고정"),
 ("기구", "—", "배선용 전선", "AWG 22 연선, 적·흑·황·녹·청 각 1 m", 1, 0, 1500, 3000, "색 규칙은 배선표 참고"),
 ("기구", "—", "열수축 튜브·케이블 타이", "혼합 세트", 1, 0, 1000, 2000, ""),
]
TOOLS = [("USB 케이블", "USB-C 또는 Micro-B (보드 규격)", 1, "펌웨어 업로드·시리얼 모니터"),
         ("USB–RS485 변환기", "PC 쪽 점검용", 1, "노드 주소 설정·읽기 시험"),
         ("멀티미터", "DC 전압·도통", 1, "DC-DC 5.0 V 확인, 극성 확인"),
         ("인두·납", "무연 또는 유연", 1, "기판 조립")]

# 배선표 (보낸 곳, 받는 곳, 신호, 전선 색, 비고)
WIRES = [
 ("J1-1 (+24V)", "F1 → D1 → U1 IN+", "+24 V", "적", "TVS1·C1 은 D1 뒤 IN+ / IN- 사이"),
 ("J1-2 (0V)", "U1 IN- · 공통 GND", "0 V", "흑", "모든 GND 한 점으로 모음"),
 ("U1 OUT+", "U2 5V · M1 5V · U3 HV · U4 VCC · U5 IN", "+5 V", "적", "C2 는 U1 출력 바로 옆"),
 ("U1 OUT-", "U2 GND · M1 GND · U3 GND · U4 GND", "GND", "흑", ""),
 ("U5 OUT (3.3 V)", "U3 LV", "+3.3 V", "주황", "보드 3V3 핀 사용 시 U5 생략"),
 ("M1 TX", "U3 LV1 → HV1 → U2 RX1 (19)", "레이더 → MCU", "황", "레벨 변환 필수"),
 ("U2 TX1 (18)", "U3 HV2 → LV2 → M1 RX", "MCU → 레이더", "녹", "5 V 직결 금지 (레이더 손상)"),
 ("U2 TX2 (16)", "U4 DI / TXD", "MCU → RS485", "청", ""),
 ("U2 RX2 (17)", "U4 RO / RXD", "RS485 → MCU", "백", "방향 핀 있는 모듈이면 DE·RE → 핀 지정(DE_PIN)"),
 ("U4 A / B", "TVS2 → J1-3 (A) / J1-4 (B)", "RS485", "차폐 꼬임선", "R1 은 JP1 로 A–B 사이 (끝 노드만)"),
 ("J1-5 (SH)", "노드 쪽은 연결 안 함", "차폐", "—", "차폐는 제어반 쪽 한 점만 접지"),
 ("U2 13번", "R2 → D2 애노드, D2 캐소드 → GND", "상태 LED", "녹", ""),
]
STEPS = [
 ("1", "U1 만 먼저 연결하고 24 V 인가 → 출력 5.0 V(4.9–5.2 V) 확인. 가변형은 이때 맞추고 고정", "5.0 V ± 0.1"),
 ("2", "전원을 끄고 U2·U3·U4·U5 장착, 극성·단락을 멀티미터로 확인 (5V–GND 저항 수백 Ω 이상)", "단락 없음"),
 ("3", "USB 로 펌웨어 업로드 (Arduino IDE, 보드 Mega 2560). 노드 주소 7·8·9 를 다르게", "업로드 성공"),
 ("4", "레이더 M1 연결 → 시리얼 모니터 115200 에서 ok=1 확인", "ok=1"),
 ("5", "사람이 앞에 섬 → present=1·LED 켜짐, 떠나면 3초 뒤 꺼짐", "반응 정상"),
 ("6", "PC 의 USB–RS485 로 레지스터 0–7 읽기 → 상태·표적 수·거리 값 확인", "응답 정상"),
 ("7", "24 V 극성을 반대로 잠깐 연결 → 동작 안 하고 부품 손상 없음(D1 보호) 확인", "보호 동작"),
 ("8", "함체 조립: 레이더 앞 함체 벽은 플라스틱, 금속 나사·브래킷이 안테나 앞에 오지 않게", "—"),
 ("9", "현장 설치 후 팬·커튼·비닐만 움직일 때 present=0 인지 확인, 필요 시 레지스터 21·22 조정", "오감지 없음"),
]

G, SOFT = "1F5C3A", "E3F1E5"
th = Side(style="thin", color="9AA8A1")
box = Border(left=th, right=th, top=th, bottom=th)
hf, hfill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor=G)
wrap = Alignment(wrap_text=True, vertical="center")
ctr = Alignment(horizontal="center", vertical="center", wrap_text=True)
MONEY = "#,##0"


def setup(ws, title, sub, cols, landscape=True):
    last = get_column_letter(len(cols))
    ws.merge_cells(f"A1:{last}1"); ws["A1"] = title; ws["A1"].font = Font(bold=True, size=15)
    ws.row_dimensions[1].height = 28
    ws.merge_cells(f"A2:{last}2"); ws["A2"] = sub; ws["A2"].font = Font(size=10, color="56665C")
    for i, (h, w) in enumerate(cols, 1):
        c = ws.cell(row=3, column=i, value=h); c.font, c.fill, c.alignment, c.border = hf, hfill, ctr, box
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.row_dimensions[3].height = 30; ws.freeze_panes = "A4"; ws.print_title_rows = "3:3"
    ws.page_setup.orientation = "landscape" if landscape else "portrait"
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.oddFooter.center.text = "&P / &N 쪽"


def put(ws, r, vals, money=(), fill=None, bold=False):
    for i, v in enumerate(vals, 1):
        c = ws.cell(row=r, column=i, value=v); c.border, c.alignment = box, wrap
        c.font = Font(size=10, bold=bold)
        if i in money: c.number_format = MONEY
        if fill: c.fill = PatternFill("solid", fgColor=fill)


def note(ws, r, lines):
    for t in lines:
        ws.cell(row=r, column=1, value=t).font = Font(size=9); r += 1


wb = Workbook()
ws = wb.active; ws.title = "파트리스트"
setup(ws, "사람 감지 노드 파트 리스트 (ATmega2560 + RD-03D)",
      f"노드 1대 조립 기준 · 총 수량 = 노드당 × {NODES}대 + 예비 · 단가는 대략값(부가세 별도) — 구매 전 확인 · 작성 2027-01",
      [("번호", 5), ("구분", 10), ("기호", 8), ("부품", 20), ("규격", 38), ("노드당", 7), ("예비", 6), ("총 수량", 7),
       ("단가 하한(원)", 12), ("단가 상한(원)", 12), ("금액 하한(원)", 13), ("금액 상한(원)", 13), ("연결·용도", 44)])
r = 4
for n, (cat, ref, name, spec, per, spare, lo, hi, use) in enumerate(PARTS, 1):
    put(ws, r, [n, cat, ref, name, spec, per, spare, f"=F{r}*{NODES}+G{r}", lo, hi, f"=H{r}*I{r}", f"=H{r}*J{r}", use],
        money=(9, 10, 11, 12))
    ws.row_dimensions[r].height = 30
    r += 1
first, last = 4, r - 1
put(ws, r, ["", "", "", f"합계 ({NODES}대 + 예비)", "", "", "", "", "", "", f"=SUM(K{first}:K{last})", f"=SUM(L{first}:L{last})",
            "함체·글랜드·브래킷·케이블은 RD-03D_pilot_BOM.xlsx"], money=(11, 12), fill=SOFT, bold=True); r += 1
put(ws, r, ["", "", "", "노드 1대당", "", "", "", "", "", "",
            f'=SUMPRODUCT(F{first}:F{last},I{first}:I{last})', f'=SUMPRODUCT(F{first}:F{last},J{first}:J{last})', "예비 제외"],
    money=(11, 12), fill=SOFT, bold=True); r += 2
note(ws, r, ["※ 레이더 UART 는 3.3 V — U3 레벨 변환 없이 Mega(5 V) TX 를 연결하면 레이더가 손상될 수 있습니다.",
             "※ Mega 보드의 VIN 핀(권장 7–12 V)에 24 V 를 넣지 마세요. U1 의 5 V 를 5V 핀에 넣습니다.",
             "※ RD-03D 의 핀 배열·커넥터 피치와 KC 전파인증 여부는 실물·판매처로 확인하세요."])

w2 = wb.create_sheet("배선표")
setup(w2, "노드 배선표", "firmware/README.md 의 배선과 같음", [("보낸 곳", 20), ("받는 곳", 40), ("신호", 14), ("전선 색", 12), ("비고", 46)])
for i, w in enumerate(WIRES):
    put(w2, 4 + i, list(w)); w2.row_dimensions[4 + i].height = 28

w3 = wb.create_sheet("조립·점검")
setup(w3, "조립·점검 순서", "순서대로 — 전원부를 먼저 확인한 뒤 모듈을 꽂습니다",
      [("순서", 6), ("작업", 90), ("합격 기준", 16), ("확인", 8)], landscape=False)
w3.page_setup.fitToHeight = 1        # 한 쪽에 (빈 쪽 방지)
for i, s in enumerate(STEPS):
    put(w3, 4 + i, list(s) + ["☐"]); w3.row_dimensions[4 + i].height = 30

w4 = wb.create_sheet("공구·점검용")
setup(w4, "공구·점검용 (노드 수와 무관, 1세트)", "이미 있으면 구매 불필요",
      [("품목", 20), ("규격", 30), ("수량", 6), ("용도", 40)], landscape=False)
for i, t in enumerate(TOOLS):
    put(w4, 4 + i, list(t))

out = os.path.join(HERE, "RD-03D_node_partlist.xlsx")
wb.save(out)
lo = sum((p * NODES + s) * l for *_, p, s, l, h, _u in PARTS)
hi = sum((p * NODES + s) * h for *_, p, s, l, h, _u in PARTS)
one_lo = sum(p * l for *_, p, s, l, h, _u in PARTS)
one_hi = sum(p * h for *_, p, s, l, h, _u in PARTS)
print(out, f"부품 {len(PARTS)}종 · 합계 {lo:,}–{hi:,} · 1대 {one_lo:,}–{one_hi:,}")
