"""제어반(컨트롤 박스) 도면 생성 (SVG 3장).

    python docs/layout/make_panel.py
      → docs/layout/4_panel_door.svg     제어반 문짝 배치도
      → docs/layout/5_panel_inside.svg   제어반 내부 배치도
      → docs/layout/6_power_circuit.svg  동력 단선도 + 제어 회로

기준: 400 ㎡ NFT 상추 온실, 3상 4선 380/220 V. 부하 용량은 예시값이므로
실제 장비 명판(정격 전류) 값으로 고친 뒤 차단기·MMS 를 다시 고른다.
릴레이 번호(#10·#11, 코일 번호)는 config/config.yaml 과 같다.
"""
from __future__ import annotations

from pathlib import Path

from make_layout import C, Svg

K = {  # 제어반 도면 전용 색
    "box": "#eceff1", "plate": "#f5f5f0", "duct": "#cfd8dc", "brk": "#fff3e0", "mc": "#e3f2fd",
    "io": "#ede7f6", "pc": "#e8f5e9", "tb": "#fffde7", "red": "#d32f2f", "green": "#2e7d32",
    "white": "#fafafa", "amber": "#ffb300", "black": "#212121", "yellow": "#fdd835",
}

# ---------------------------------------------------------------------------
# 부하 목록 (단선도·부하표·문짝 공용). 전류는 220 V 단상 / 380 V 3상 기준 추정값
# ---------------------------------------------------------------------------
LOADS = [
    # 기호, 보호기, 개폐기, 부하, kW, 상, 전류(A), 부하 기호
    ("EF1", "MMS1 3P 1.6–2.5A", "MC1 9A", "배기팬 1", 0.75, "RST", 1.9, "M"),
    ("EF2", "MMS2 3P 1.6–2.5A", "MC2 9A", "배기팬 2", 0.75, "RST", 1.9, "M"),
    ("FOG", "MMS3 6–10A (2극 사용)", "MC3 12A", "포그 펌프", 1.1, "R", 6.5, "M"),
    ("NFT", "MMS4 2.5–4A (2극 사용)", "MC4 9A", "NFT 순환펌프", 0.4, "S", 2.6, "M"),
    ("CF", "CB2 2P 10A", "MC5 9A", "유동팬 4대", 0.4, "S", 2.2, "M"),
    ("CH", "CB4 2P 15A", "MC6 12A", "양액 칠러", 0.6, "S", 3.5, "M"),
    ("WH", "CB5 2P 10A", "MC7 9A", "수온 히터", 1.0, "T", 4.5, "H"),
    ("DP", "CB3 2P 10A", "릴레이 #10 직결·F 2A", "원액펌프 4·보충밸브", 0.14, "R", 0.8, "P"),
    ("PNL", "CB6 2P 10A", "—", "반 내 팬·히터·콘센트", 0.2, "R", 1.0, "B"),
    ("CTL", "CB1 2P 10A", "UPS 600VA", "PC·허브·SMPS 24V", 0.3, "T", 1.5, "B"),
]


def phase_sum() -> dict[str, float]:
    s = {"R": 0.0, "S": 0.0, "T": 0.0}
    for *_, kw, ph, amp, _sym in LOADS:
        for p in ph:
            s[p] += amp
    return s


def table(g: Svg, x, y, cols, rows, widths, row_h=26, head_fill="#eceff1", size=12):
    """간단한 표. cols = 머리글, rows = 행 목록."""
    tw = sum(widths)
    g.rect(x, y, tw, row_h, fill=head_fill, stroke=C["wall"], sw=1)
    cx = x
    for c, w in zip(cols, widths):
        g.text(cx + 6, y + row_h - 8, c, size=size, weight=700)
        cx += w
    for i, r in enumerate(rows):
        ry = y + row_h * (i + 1)
        g.rect(x, ry, tw, row_h, fill="#fff" if i % 2 == 0 else "#fafafa", stroke="#cfd8dc", sw=1)
        cx = x
        for v, w in zip(r, widths):
            g.text(cx + 6, ry + row_h - 8, v, size=size)
            cx += w
    return y + row_h * (len(rows) + 1)


# =============================================================================
# 4. 문짝 배치도
# =============================================================================
DOOR_CLIMATE = ["배기팬 1", "배기팬 2", "냉방", "난방", "포그", "유동팬"]
DOOR_NFT = ["순환펌프", "원수보충", "칠러", "수온히터", "원액투입", "예비"]


def door() -> Path:
    g = Svg(1600, 1110, "④ 제어반 문짝 배치도 — CP-1 (W700 × H1000 × D300 mm)",
            "앞에서 본 모습 · 축척 1 mm = 0.9 px · 표시등·스위치는 Ø22 표준품 · 비상정지 Ø40")
    k, ox, oy = 0.9, 90.0, 130.0

    def P(x, y):
        return ox + x * k, oy + y * k

    # 외함·경첩·손잡이
    g.rect(*P(0, 0), 700 * k, 1000 * k, fill=K["box"], stroke=C["wall"], sw=3, rx=6)
    g.rect(*P(15, 15), 670 * k, 970 * k, fill="none", stroke="#b0bec5", sw=1, rx=4)
    for hy in (120, 880):
        g.rect(ox - 9, oy + hy * k - 22, 9, 44, fill="#90a4ae", stroke=C["wall"], sw=1)
    g.text(ox - 14, oy + 500 * k, "경첩", size=11, fill=C["muted"], anchor="end")
    hx, hy = P(655, 830)
    g.rect(hx - 9, hy, 18, 110 * k, fill="#78909c", stroke=C["wall"], sw=1.2, rx=4)
    g.circle(hx, hy + 112 * k, 7, fill="#fff", stroke=C["wall"], sw=1.5)
    g.text(hx - 16, hy + 50, "손잡이·열쇠", size=11, fill=C["muted"], anchor="end")

    # 명판
    tx, ty = P(200, 25)
    g.rect(tx, ty, 300 * k, 40 * k, fill="#263238", rx=3)
    g.text(tx + 150 * k, ty + 24, "스마트팜 통합 제어반 CP-1", size=15, weight=700, fill="#fff", anchor="middle")

    def lamp(x, y, col, label, sub=""):
        cx, cy = P(x, y)
        g.circle(cx, cy, 15, fill="#b0bec5", stroke=C["wall"], sw=1.2)
        g.circle(cx, cy, 10, fill=col, stroke="#455a64", sw=1)
        g.text(cx, cy + 32, label, size=12, weight=600, anchor="middle")
        if sub:
            g.text(cx, cy + 47, sub, size=10, fill=C["muted"], anchor="middle")

    def selector(x, y, pos3=True):
        cx, cy = P(x, y)
        g.circle(cx, cy, 15, fill="#b0bec5", stroke=C["wall"], sw=1.2)
        g.circle(cx, cy, 11, fill=K["black"])
        g.line(cx, cy, cx + 8, cy - 8, stroke="#fff", sw=3)  # 손잡이: 자동 위치
        labels = [("수동", -26, -12), ("정지", 0, -22), ("자동", 26, -12)] if pos3 else \
            [("정지", -20, -18), ("자동", 20, -18)]
        for t, dx, dy in labels:
            g.text(cx + dx, cy + dy, t, size=9.5, fill=C["text"], anchor="middle")

    def plate(x, y, label):
        cx, cy = P(x, y)
        g.rect(cx - 43, cy - 12, 86, 24, fill="#fff", stroke="#78909c", sw=1, rx=2)
        g.text(cx, cy + 5, label, size=12, weight=700, anchor="middle")

    # 상단: 전원·자동운전·경보·부저정지·비상정지
    lamp(85, 140, K["white"], "전원", "WL AC220V")
    lamp(185, 140, "#66bb6a", "자동운전", "GL DC24V")
    lamp(285, 140, "#ef5350", "경보", "RL DC24V")
    cx, cy = P(385, 140)
    g.circle(cx, cy, 15, fill="#b0bec5", stroke=C["wall"], sw=1.2)
    g.circle(cx, cy, 11, fill=K["black"])
    g.text(cx, cy + 32, "부저 정지", size=12, weight=600, anchor="middle")
    g.text(cx, cy + 47, "PB 1a", size=10, fill=C["muted"], anchor="middle")
    bx, by = P(470, 140)
    g.circle(bx, by, 9, fill="#37474f")
    g.text(bx, by + 32, "부저", size=12, weight=600, anchor="middle")
    g.text(bx, by + 47, "BZ DC24V", size=10, fill=C["muted"], anchor="middle")
    ex, ey = P(590, 135)
    g.circle(ex, ey, 34, fill=K["yellow"], stroke=C["wall"], sw=1.2)
    g.circle(ex, ey, 21, fill=K["red"], stroke="#b71c1c", sw=2)
    g.text(ex, ey + 50, "비상정지", size=12, weight=700, fill=K["red"], anchor="middle")
    g.text(ex, ey + 65, "EMS 2b 잠금식", size=10, fill=C["muted"], anchor="middle")

    # 환경 / 양액 구획
    xs = [80 + i * 108 for i in range(6)]
    for top, title, names, col in ((235, "환경 제어", DOOR_CLIMATE, C["air"]),
                                   (535, "NFT 양액", DOOR_NFT, C["return"])):
        rx, ry = P(30, top)
        g.rect(rx, ry, 640 * k, 265 * k, fill="none", stroke=col, sw=1.5, rx=6, dash="7 4")
        g.rect(rx + 10, ry - 10, 86, 20, fill=K["box"])
        g.text(rx + 16, ry + 5, title, size=13, weight=700, fill=col)
        for x, name in zip(xs, names):
            if name == "예비":
                plate(x, top + 45, "예비")
                cx, cy = P(x, top + 115)
                g.circle(cx, cy, 13, fill="#cfd8dc", stroke="#90a4ae", sw=1)
                g.text(cx, cy + 4, "막음", size=9, fill=C["muted"], anchor="middle")
                continue
            plate(x, top + 45, name)
            lamp(x, top + 115, "#66bb6a", "운전", "")
            selector(x, top + 210, pos3=name not in ("유동팬", "원액투입"))

    # 하단: 흡기 필터 · 케이블 안내
    fx, fy = P(60, 840)
    g.rect(fx, fy, 150 * k, 120 * k, fill="#cfd8dc", stroke=C["wall"], sw=1.2, rx=3)
    for i in range(8):
        g.line(fx + 10, fy + 12 + i * 12, fx + 150 * k - 10, fy + 12 + i * 12, stroke="#90a4ae", sw=2)
    g.text(fx + 75 * k, fy + 120 * k + 18, "흡기 필터 그릴", size=11, fill=C["muted"], anchor="middle")
    nx, ny = P(400, 900)
    g.text(nx, ny, "케이블은 하부 글랜드로 인입", size=11, fill=C["muted"], anchor="middle")
    g.text(nx, ny + 16, "배기 필터팬: 우측면 상부", size=11, fill=C["muted"], anchor="middle")

    # 오른쪽: 규격표 · 선택스위치 동작 · 주의
    x0 = 790
    g.text(x0, 140, "표시등·스위치 규격", size=16, weight=700)
    y = table(g, x0, 152, ["기호", "명칭", "규격"], [
        ["WL", "전원등", "백색 LED Ø22, AC 220 V"],
        ["GL", "자동운전등", "녹색 Ø22, DC 24 V — PC 프로그램 정상 시 점등"],
        ["RL·BZ", "경보등·부저", "적색 Ø22 + 부저 Ø22, DC 24 V"],
        ["PB", "부저 정지", "흑색 누름버튼 Ø22, 1a"],
        ["EMS", "비상정지", "적색 버섯형 Ø40, 2b, 돌려서 복귀"],
        ["GL", "장비 운전등", "녹색 Ø22, AC 220 V (MC 보조 a접점)"],
        ["SS", "선택스위치 3단", "수동–정지–자동, Ø22, 2a"],
        ["SS", "선택스위치 2단", "정지–자동 (유동팬·원액투입)"],
        ["NP", "명판", "아크릴 각인 96 × 26 mm"],
    ], [70, 120, 560])
    g.text(x0, y + 40, "선택스위치 동작", size=16, weight=700)
    y = table(g, x0, y + 52, ["위치", "동작"], [
        ["수동", "PC 와 무관하게 강제 운전 (비상정지·과부하·저저수위·냉난방 인터록은 그대로 유효)"],
        ["정지", "운전 금지 — 정비할 때"],
        ["자동", "PC 명령(Modbus 릴레이 모듈)대로 운전 — 평소 위치"],
    ], [70, 680])
    g.text(x0, y + 40, "설계 포인트", size=16, weight=700)
    notes = [
        "1. 원액투입은 수동 위치를 두지 않음 — 사람이 켜 둔 채 잊으면 EC·pH 과투입 사고",
        "2. 순환펌프는 자동 위치에서 PC·통신이 죽어도 계속 운전 (릴레이 b접점 배선, 페일세이프)",
        "3. 순환펌프는 저저수위(공운전)면 수동 위치에서도 정지",
        "4. 냉방·난방은 릴레이 b접점으로 서로 막음 — 동시 운전 불가",
        "5. 비상정지는 모든 MC 코일 전원을 끊음. PC·통신·센서 전원은 살아 있어 기록은 계속",
        "6. 외함: 강판 분체도장 IP55 이상, 직사광선 피해 기계실 벽에 설치, 바닥에서 300 mm 이상",
    ]
    for i, n in enumerate(notes):
        g.text(x0, y + 66 + i * 24, n, size=13)
    return g.save("4_panel_door.svg")


# =============================================================================
# 5. 내부 배치도
# =============================================================================
def inside() -> Path:
    g = Svg(1600, 1250, "⑤ 제어반 내부 배치도 — 취부판 640 × 940 mm",
            "문을 열고 앞에서 본 모습 · 축척 1 mm = 1 px · 회색 띠는 배선 덕트(80 × 40 mm 상당) · 번호는 오른쪽 부품표")
    ox, oy = 110.0, 150.0  # 취부판 왼쪽 위

    g.rect(ox - 30, oy - 30, 700, 1000, fill=K["box"], stroke=C["wall"], sw=3, rx=6)
    g.rect(ox, oy, 640, 940, fill=K["plate"], stroke="#90a4ae", sw=1.5)

    def R(x, y, w, h, label, fill, n=None, size=12, sub=""):
        g.rect(ox + x, oy + y, w, h, fill=fill, stroke=C["wall"], sw=1.2, rx=2)
        cy = oy + y + h / 2 + (0 if sub else 4)
        g.text(ox + x + w / 2, cy, label, size=size, weight=700, anchor="middle")
        if sub:
            g.text(ox + x + w / 2, cy + 15, sub, size=10, fill=C["muted"], anchor="middle")
        if n is not None:
            g.tag(ox + x + 2, oy + y + 2, n)

    def duct_h(y, h=40):
        g.rect(ox + 40, oy + y, 560, h, fill=K["duct"], stroke="#90a4ae", sw=1)

    # 덕트: 좌우 세로 + 줄 사이 가로
    g.rect(ox, oy, 40, 940, fill=K["duct"], stroke="#90a4ae", sw=1)
    g.rect(ox + 600, oy, 40, 940, fill=K["duct"], stroke="#90a4ae", sw=1)
    for yy in (0, 180, 410, 600, 790):
        duct_h(yy, 40 if yy != 790 else 30)
    g.text(ox + 20, oy + 470, "세로 덕트 (동력)", size=11, fill=C["muted"], anchor="middle", rotate=-90)
    g.text(ox + 620, oy + 470, "세로 덕트 (신호·통신)", size=11, fill=C["muted"], anchor="middle", rotate=-90)

    # DIN 레일
    for yy in (110, 315, 525, 715):
        g.line(ox + 50, oy + yy, ox + 590, oy + yy, stroke="#9e9e9e", sw=4)

    # 1열: 차단기
    R(60, 55, 72, 110, "SPD", K["brk"], 1, sub="4P")
    R(142, 55, 72, 110, "ELB", K["brk"], 2, sub="4P 30A")
    for i in range(6):
        R(228 + i * 38, 55, 36, 110, f"CB{i + 1}", K["brk"], 3 if i == 0 else None, size=11)
    g.rect(ox + 462, oy + 55, 128, 110, fill=K["plate"], stroke="#90a4ae", sw=1.2, dash="5 4", rx=2)
    g.text(ox + 526, oy + 115, "예비 2P × 3", size=11, fill=C["muted"], anchor="middle")

    # 2열: MMS + MC, 보조계전기, 퓨즈
    for i in range(4):
        R(60 + i * 50, 235, 45, 75, f"MMS{i + 1}", K["brk"], 4 if i == 0 else None, size=10)
        R(60 + i * 50, 320, 45, 75, f"MC{i + 1}", K["mc"], 5 if i == 0 else None, size=10)
    for i in range(3):
        R(270 + i * 50, 320, 45, 75, f"MC{i + 5}", K["mc"], None, size=10)
    for i in range(6):
        R(270 + i * 16, 245, 14, 60, "", K["tb"], None)
    g.text(ox + 318, oy + 240, "F1–F6", size=10, fill=C["muted"], anchor="middle")
    g.tag(ox + 270, oy + 247, 6)
    for i, nm in enumerate(["RY-C", "RY-H", "RY-BZ", "RY-LL"]):
        R(430 + i * 40, 330, 36, 55, nm, K["mc"], 7 if i == 0 else None, size=9)
    g.text(ox + 508, oy + 400, "보조 계전기 (소켓형)", size=10, fill=C["muted"], anchor="middle")

    # 3열: 24V 전원, Modbus I/O
    R(60, 465, 95, 115, "SMPS", K["io"], 8, sub="24V 120W")
    R(170, 465, 125, 90, "릴레이 #10", K["io"], 9, sub="RO 8점 Modbus")
    R(305, 465, 125, 90, "릴레이 #11", K["io"], None, sub="RO 8점 Modbus")
    R(440, 465, 80, 90, "입력 #3", K["io"], 10, sub="DI/AI")
    R(530, 465, 24, 90, "", K["io"], 11)
    g.text(ox + 542, oy + 572, "SPD", size=9, fill=C["muted"], anchor="middle")
    R(560, 465, 32, 90, "", K["io"], 12)
    g.text(ox + 576, oy + 572, "변환", size=9, fill=C["muted"], anchor="middle")

    # 4열: PC, UPS, 허브, 온도조절기, 콘센트, 조명
    R(60, 655, 170, 120, "산업용 PC", K["pc"], 13, sub="팬리스 · Docker")
    R(240, 655, 110, 120, "UPS", K["pc"], 14, sub="600VA · 받침대")
    R(360, 655, 110, 55, "허브", K["pc"], 15, sub="5포트")
    R(480, 655, 110, 30, "LED 조명", K["pc"], None, size=10)
    R(360, 720, 50, 55, "TH", K["io"], 16, size=11)
    R(420, 720, 50, 55, "콘센트", K["io"], None, size=10)
    R(480, 700, 110, 75, "", K["plate"], None)
    g.text(ox + 535, oy + 742, "도면함", size=11, fill=C["muted"], anchor="middle")

    # 5열: 단자대, 접지바, 히터
    R(60, 830, 260, 45, "TB1 동력 단자대", K["tb"], 17, size=11)
    R(330, 830, 200, 45, "TB2 신호 단자대", K["tb"], 18, size=11)
    R(540, 830, 52, 45, "PE", "#c8e6c9", 19, size=11)
    R(60, 888, 150, 42, "결로방지 히터", "#ffebee", 20, size=10)

    # 측면 배기팬(외함 밖에 표시)
    g.rect(ox + 670, oy + 20, 26, 120, fill="#cfd8dc", stroke=C["wall"], sw=1.2)
    g.text(ox + 683, oy + 160, "배기팬", size=11, fill=C["muted"], anchor="middle")
    g.text(ox + 683, oy + 175, "(측면)", size=11, fill=C["muted"], anchor="middle")
    g.tag(ox + 683, oy + 10, 21)

    # 하부 글랜드
    gy = oy + 1000
    g.text(ox - 30, gy + 6, "하부 판 케이블 글랜드 (아래에서 본 모습)", size=12, weight=600)
    glands = [("PG21", 6, "동력"), ("PG16", 8, "센서·통신"), ("PG13.5", 6, "예비")]
    x = ox - 20
    for name, n, use in glands:
        r = {"PG21": 14, "PG16": 11, "PG13.5": 9}[name]
        for i in range(n):
            g.circle(x + r, gy + 34, r, fill="#fff", stroke=C["wall"], sw=1.2)
            x += 2 * r + 8
        g.text(x - (2 * r + 8) * n / 2 - 4, gy + 70, f"{name} × {n} ({use})", size=10,
               fill=C["muted"], anchor="middle")
        x += 18

    # 부품표 (오른쪽)
    x0 = 860
    g.text(x0, 140, "내부 부품표", size=16, weight=700)
    table(g, x0, 152, ["번호", "부품", "규격(예시) · 수량"], [
        ["1", "서지 보호기 SPD", "4P, 낙뢰·서지 보호 · 1"],
        ["2", "누전차단기 ELB (주차단기)", "4P 30A 30mA · 1"],
        ["3", "분기 차단기 CB1–CB6", "2P 10A ×5, 2P 15A ×1"],
        ["4", "전동기 보호 차단기 MMS1–4", "1.6–2.5A ×2, 6–10A ×1, 2.5–4A ×1"],
        ["5", "전자접촉기 MC1–MC7", "9A AC220V 코일 ×5, 12A ×2"],
        ["6", "퓨즈 단자 F1–F6", "제어 2A·24V 1A·원액펌프 2A ×4"],
        ["7", "보조 계전기 RY-C/H/BZ/LL", "소켓형 2c (냉방·난방·부저·저저수위)"],
        ["8", "직류 전원 SMPS", "24V 120W (5A) · 1"],
        ["9", "Modbus 릴레이 모듈 #10·#11", "RS485, RO 8점, 통신 감시 기능 · 2"],
        ["10", "입력 모듈 #3", "DI 4점 + AI 1점 (플로트 3·유량) · 1"],
        ["11", "RS485 서지 보호기", "2선용 · 1"],
        ["12", "USB–RS485 변환기", "절연형 권장 · 1"],
        ["13", "산업용 PC", "팬리스 4코어, 8GB, SSD 128GB+ · 1"],
        ["14", "UPS", "600VA 정현파 (PC·허브·SMPS) · 1"],
        ["15", "스위칭 허브", "5포트 · 1"],
        ["16", "온도조절기 TH", "반 내 35℃ 배기팬 ON / 5℃ 히터 ON"],
        ["17", "동력 단자대 TB1", "6㎟·2.5㎟ 단자, 약 30점"],
        ["18", "신호 단자대 TB2", "1.5㎟ 이하, 약 40점"],
        ["19", "접지 바 PE", "외함·문짝·차폐선 접지"],
        ["20", "결로 방지 히터", "50W (겨울철 결로 시) · 선택"],
        ["21", "필터팬 (흡기 문짝·배기 측면)", "Ø120급 AC220V · 1 세트"],
    ], [52, 260, 400], row_h=25, size=12)
    y = 152 + 25 * 22 + 40
    g.text(x0, y, "배선 원칙", size=16, weight=700)
    for i, n in enumerate([
        "1. 동력선(왼쪽 덕트)과 신호·RS485(오른쪽 덕트)를 나눠 노이즈를 막는다",
        "2. 전선 색(KEC): L1 갈 · L2 흑 · L3 회 · N 청 · PE 녹황 · DC24V+ 적 · 0V 청",
        "3. RS485 는 차폐 꼬임선, 차폐는 제어반 쪽 한 점만 접지, 끝단 120 Ω",
        "4. 모든 전선 양 끝에 선 번호 튜브, 단자대에는 단자 번호",
        "5. 덕트 점유율 60 % 이하로 두어 증설 여유를 남긴다",
    ]):
        g.text(x0, y + 28 + i * 23, n, size=13)
    return g.save("5_panel_inside.svg")


# =============================================================================
# 6. 동력 단선도 + 제어 회로
# =============================================================================
def circuit() -> Path:
    g = Svg(1800, 1320, "⑥ 동력 단선도 + 제어 회로",
            "3상 4선 380/220 V 60 Hz · 부하 kW·전류는 예시값(장비 명판 값으로 다시 계산) · 릴레이 번호는 config.yaml 과 같음")

    # ---------------- 단선도 ----------------
    bx = 450
    g.text(bx, 108, "분전반에서 인입 3φ4W 380/220V", size=12, weight=600, anchor="middle")
    g.line(bx, 115, bx, 330, stroke=C["power"], sw=3)
    # SPD 가지
    g.line(bx, 160, bx + 60, 160, stroke=C["power"], sw=2)
    g.rect(bx + 60, 146, 60, 28, fill=K["brk"], stroke=C["wall"], sw=1.2)
    g.text(bx + 90, 165, "SPD", size=11, weight=700, anchor="middle")
    g.line(bx + 120, 160, bx + 140, 160, stroke=C["wall"], sw=1.5)
    for i in range(3):
        g.line(bx + 132 + i * 5, 166 + i * 4, bx + 148 - i * 5, 166 + i * 4, stroke=C["wall"], sw=1.5)
    g.line(bx + 140, 160, bx + 140, 166, stroke=C["wall"], sw=1.5)
    # ELB
    g.rect(bx - 40, 210, 80, 46, fill=K["brk"], stroke=C["wall"], sw=1.5)
    g.text(bx, 230, "ELB 4P", size=12, weight=700, anchor="middle")
    g.text(bx, 247, "30A 30mA", size=11, anchor="middle")
    g.text(bx + 50, 290, "주 간선 6㎟", size=11, fill=C["muted"])
    # 모선
    xs = [80 + i * 82 for i in range(len(LOADS))]
    g.line(xs[0] - 20, 330, xs[-1] + 20, 330, stroke=C["power"], sw=5)
    g.text(xs[-1] + 26, 335, "모선 R·S·T·N", size=11, fill=C["muted"])
    for x, (code, prot, sw_, name, kw, ph, amp, sym) in zip(xs, LOADS):
        g.line(x, 330, x, 590, stroke=C["power"], sw=2)
        g.circle(x, 330, 4, fill=C["power"])
        g.rect(x - 30, 365, 60, 34, fill=K["brk"], stroke=C["wall"], sw=1.2)
        g.text(x, 387, prot.split()[0], size=11, weight=700, anchor="middle")
        if sw_ != "—":
            fill = K["mc"] if sw_.startswith("MC") else K["pc"]
            lab = sw_.split()[0] if sw_.startswith(("MC", "UPS")) else "RY#10"
            g.rect(x - 30, 440, 60, 34, fill=fill, stroke=C["wall"], sw=1.2)
            g.text(x, 462, lab, size=11, weight=700, anchor="middle")
        if sym in "MH":
            g.circle(x, 610, 22, fill="#fff", stroke=C["wall"], sw=1.6)
            g.text(x, 616, sym, size=15, weight=700, anchor="middle")
        else:
            g.rect(x - 24, 590, 48, 40, fill="#fff", stroke=C["wall"], sw=1.6, rx=4)
            g.text(x, 615, "부하", size=11, anchor="middle")
        g.text(x, 652, code, size=11, weight=700, anchor="middle")
        g.text(x, 668, ph, size=11, fill=C["power"], weight=700, anchor="middle")
    # 히트펌프 (별도 회로)
    hx = 790
    g.rect(hx - 70, 120, 150, 70, fill="#fff", stroke=C["heat"], sw=1.5, dash="6 4", rx=6)
    g.text(hx + 5, 145, "히트펌프 냉난방기", size=12, weight=700, fill=C["heat"], anchor="middle")
    g.text(hx + 5, 162, "동력: 분전반 별도 회로", size=10, fill=C["muted"], anchor="middle")
    g.text(hx + 5, 177, "제어반은 무전압 접점만", size=10, fill=C["muted"], anchor="middle")

    # 부하표
    ty = 700
    rows = [[code, prot, sw_, name, f"{kw:g}", ph, f"{amp:g}"] for code, prot, sw_, name, kw, ph, amp, _ in LOADS]
    end = table(g, 40, ty, ["기호", "보호기", "개폐기", "부하", "kW", "상", "A"], rows,
                [52, 175, 150, 160, 45, 45, 45], row_h=25, size=11.5)
    ps = phase_sum()
    total_kw = sum(r[4] for r in LOADS)
    g.text(40, end + 26, f"상별 전류(추정): R {ps['R']:.1f} A · S {ps['S']:.1f} A · T {ps['T']:.1f} A  "
                         f"/ 합계 약 {total_kw:.1f} kW", size=13, weight=700)
    g.text(40, end + 48, "→ 상 불평형 25 % 이내. ELB 30A 는 증설 여유 포함(현재 최대 상 약 12 A).", size=12)
    g.text(40, end + 68, "→ 분기 2.5㎟, 제어 1.5㎟, 신호 0.75㎟ 차폐선. 전선 굵기는 거리·전압강하로 다시 확인.", size=12)

    # ---------------- 제어 회로 (사다리도) ----------------
    L, N = 930, 1740

    def wire(x1, y1, x2, y2, col=C["text"]):
        g.line(x1, y1, x2, y2, stroke=col, sw=1.6)

    def dot(x, y):
        g.circle(x, y, 3.5, fill=C["text"])

    def contact(x, y, label, nc=False, sub="", pb=False):
        g.rect(x - 9, y - 12, 18, 24, fill="#fff")
        g.line(x - 9, y, x - 6, y, stroke=C["text"], sw=1.6)
        g.line(x + 6, y, x + 9, y, stroke=C["text"], sw=1.6)
        g.line(x - 6, y - 11, x - 6, y + 11, stroke=C["text"], sw=2)
        g.line(x + 6, y - 11, x + 6, y + 11, stroke=C["text"], sw=2)
        if nc:
            g.line(x - 11, y + 11, x + 11, y - 11, stroke=C["text"], sw=1.6)
        if pb:
            g.line(x - 8, y - 17, x + 8, y - 17, stroke=C["text"], sw=1.6)
            g.line(x, y - 17, x, y - 11, stroke=C["text"], sw=1.6)
        g.text(x, y - 21 if not pb else y - 23, label, size=10.5, weight=600, anchor="middle")
        if sub:
            g.text(x, y + 25, sub, size=9.5, fill=C["muted"], anchor="middle")

    def coil(x, y, label, kind="coil"):
        g.rect(x - 15, y - 15, 30, 30, fill="#fff")
        g.circle(x, y, 13, fill="#fff", stroke=C["text"], sw=1.8)
        if kind == "lamp":
            g.line(x - 9, y - 9, x + 9, y + 9, stroke=C["text"], sw=1.4)
            g.line(x - 9, y + 9, x + 9, y - 9, stroke=C["text"], sw=1.4)
        elif kind == "bz":
            g.text(x, y + 4, "BZ", size=9, weight=700, anchor="middle")
        g.text(x, y - 19, label, size=10.5, weight=700, anchor="middle")

    def rails(y1, y2, l_lab, n_lab, col):
        g.line(L, y1, L, y2, stroke=col, sw=3)
        g.line(N, y1, N, y2, stroke=col, sw=3)
        g.text(L, y1 - 8, l_lab, size=11, weight=700, fill=col, anchor="middle")
        g.text(N, y1 - 8, n_lab, size=11, weight=700, fill=col, anchor="middle")

    def rung(y, title, ry, inter=(), aux="MMS 보조a", out="MC", lamp=True, ry_nc=False, ry_sub=""):
        """표준 장비 회로: 비상정지 → 선택스위치(수동 / 자동+릴레이) → 인터록 → 보호 → 코일."""
        g.text(L + 10, y - 34, title, size=12, weight=700, fill=C["ctrl"])
        wire(L, y, N, y)
        dot(L, y)
        contact(985, y, "EMS", nc=True)
        # 선택스위치 가지
        wire(1025, y, 1025, y + 48)
        wire(1025, y + 48, 1205, y + 48)
        wire(1205, y, 1205, y + 48)
        dot(1025, y)
        dot(1205, y)
        contact(1110, y, "SS 수동")
        contact(1065, y + 48, "SS 자동")
        contact(1150, y + 48, ry, nc=ry_nc, sub=ry_sub)
        x = 1260
        for lab, nc in inter:
            contact(x, y, lab, nc=nc)
            x += 75
        if aux:
            contact(1420, y, aux)
        coil(1560, y, out)
        if lamp:
            wire(1500, y, 1500, y + 48)
            wire(1500, y + 48, 1680, y + 48)
            wire(1680, y, 1680, y + 48)
            dot(1500, y)
            dot(1680, y)
            coil(1590, y + 48, "운전등", kind="lamp")

    rails(150, 830, "L (F1 2A)", "N", C["power"])
    g.text(L, 128, "AC 220 V 제어 회로", size=14, weight=700, anchor="start")
    rung(200, "(a) 배기팬 1 — 배기팬 2·포그·유동팬·칠러·수온히터도 같은 모양", "RY10-0",
         aux="MMS1 보조a", out="MC1")
    rung(340, "(b) NFT 순환펌프 — 페일세이프", "RY11-0", inter=[("RY-LL", False)],
         aux="MMS4 보조a", out="MC4", ry_nc=True, ry_sub="b접점")
    rung(480, "(c) 냉방 — 히트펌프 외부입력", "RY10-1", inter=[("RY-H", True)], aux="", out="RY-C")
    rung(620, "(d) 난방 — 히트펌프 외부입력", "RY10-2", inter=[("RY-C", True)], aux="", out="RY-H")
    g.text(L + 10, 735, "(e) 전원등", size=12, weight=700, fill=C["ctrl"])
    wire(L, 770, N, 770)
    dot(L, 770)
    coil(1335, 770, "WL", kind="lamp")
    notes = ["(b) RY-LL = 저저수위 플로트로 움직이는 보조계전기. 물 없으면 수동 위치에서도 정지(공운전 방지)",
             "(b) RY11-0 은 b접점: PC·통신·전원이 죽어 코일이 꺼지면 접점이 닫혀 펌프는 계속 돎",
             "(c)(d) RY-C·RY-H 의 a접점을 히트펌프 실내기 외부운전 단자에 연결. 서로 b접점으로 막아 동시 운전 불가"]
    # DC 24V
    rails(890, 1275, "+24V", "0V", C["ctrl"])
    g.text(L, 868, "DC 24 V 경보·표시 회로", size=14, weight=700)
    # 저저수위 계전기
    g.text(L + 10, 916, "(f) 저저수위 플로트 → RY-LL (물 있으면 ON, 단선돼도 안전 쪽)", size=12, weight=700, fill=C["ctrl"])
    wire(L, 965, N, 965)
    dot(L, 965)
    contact(1150, 965, "LLS 플로트")
    coil(1560, 965, "RY-LL")
    # 경보
    g.text(L + 10, 1020, "(g) 경보: PC 경보 출력 · 저저수위 → 경보등·부저", size=12, weight=700, fill=C["ctrl"])
    y = 1060
    wire(L, y, 1240, y)
    dot(L, y)
    contact(1060, y, "RY11-4")
    wire(1010, y, 1010, y + 46)
    wire(1010, y + 46, 1110, y + 46)
    wire(1110, y, 1110, y + 46)
    dot(1010, y)
    dot(1110, y)
    contact(1060, y + 46, "RY-LL", nc=True)
    wire(1240, y, 1240, y + 92)
    dot(1240, y)
    dot(1240, y + 46)
    # 가지 1: 경보등
    wire(1240, y, N, y)
    coil(1560, y, "RL 경보등", kind="lamp")
    # 가지 2: 부저
    wire(1240, y + 46, N, y + 46)
    contact(1340, y + 46, "RY-BZ", nc=True)
    coil(1560, y + 46, "부저", kind="bz")
    # 가지 3: 부저 정지 자기유지
    wire(1240, y + 92, N, y + 92)
    contact(1310, y + 92, "PB 부저정지", pb=True)
    wire(1280, y + 92, 1280, y + 128)
    wire(1280, y + 128, 1400, y + 128)
    wire(1400, y + 92, 1400, y + 128)
    dot(1280, y + 92)
    dot(1400, y + 92)
    contact(1340, y + 128, "RY-BZ")
    coil(1560, y + 92, "RY-BZ")
    # 자동운전등
    g.text(L + 10, 1232, "(h) 자동운전등: PC 가 10초마다 켬. 통신 끊기면 모듈 감시 기능이 꺼서 소등", size=12, weight=700, fill=C["ctrl"])
    wire(L, 1275, N, 1275)
    dot(L, 1275)
    contact(1150, 1275, "RY11-5")
    coil(1560, 1275, "GL 자동운전", kind="lamp")
    # 메모
    for i, n in enumerate(notes):
        g.text(40, end + 110 + i * 22, n, size=11.5, fill=C["text"])
    return g.save("6_power_circuit.svg")


if __name__ == "__main__":
    for f in (door, inside, circuit):
        print(f())
