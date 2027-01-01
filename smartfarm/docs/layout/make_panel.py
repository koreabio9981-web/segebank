"""제어반(컨트롤 박스) 도면 생성 (SVG 3장).

    cd docs/layout && python make_panel.py
      → 4_panel_door.svg     제어반 문짝 배치도
      → 5_panel_inside.svg   제어반 내부 배치도
      → 6_power_circuit.svg  동력 단선도 + 제어 회로

기준: 500평(1,664 ㎡) 4연동 NFT 상추 온실, 천창·측창 자동 개폐, 3상 4선 380/220 V.
부하 용량은 예시값이므로 실제 장비 명판(정격 전류) 값으로 LOADS 를 고친 뒤 다시 생성한다.
릴레이 번호(#10·#11·#12, 코일 번호)는 config/config.yaml 과 같다.
"""
from __future__ import annotations

from pathlib import Path

from make_layout import C, Svg

K = {  # 제어반 도면 전용 색
    "box": "#eceff1", "plate": "#f5f5f0", "duct": "#cfd8dc", "brk": "#fff3e0", "mc": "#e3f2fd",
    "io": "#ede7f6", "pc": "#e8f5e9", "tb": "#fffde7", "red": "#d32f2f", "green": "#2e7d32",
    "white": "#fafafa", "black": "#212121", "yellow": "#fdd835",
}

ENCL = "W1000 × H1800 × D400 mm 자립형"

# ---------------------------------------------------------------------------
# 부하 목록 (단선도·부하표 공용). 전류는 220 V 단상 / 380 V 3상 기준 추정값
# ---------------------------------------------------------------------------
LOADS = [
    # 기호, 보호기, 개폐기, 부하, kW, 상, 전류(A), 부하 기호
    ("EF", "MMS1–4 각 1.6–2.5A", "MC1 12A", "배기팬 4대 × 0.75", 3.0, "RST", 7.6, "M"),
    ("RV", "MMS5–8 각 1–1.6A", "MC2·3-1~4 9A 정·역 ×4", "천창 모터 4대 × 0.4", 1.6, "RST", 4.4, "M"),
    ("FOG", "MMS9 4–6.3A", "MC4 9A", "포그 펌프 2.2", 2.2, "RST", 4.8, "M"),
    ("SC", "MMS11 1–1.6A", "MC10·11 9A 정·역", "차광커튼 모터 0.4", 0.4, "RST", 1.1, "M"),
    ("NFT", "MMS10 2.5–4A", "MC5 9A", "NFT 순환펌프 1.5", 1.5, "RST", 3.5, "M"),
    ("WH", "CB8 3P 10A", "MC6 9A", "수온 히터 3.0", 3.0, "RST", 4.6, "H"),
    ("CH", "CB4 2P 20A", "MC9 18A", "양액 칠러 1.5", 1.5, "R", 8.0, "M"),
    ("DP", "CB6 2P 10A", "릴레이 직결·F 2A", "원액펌프·보충·관수밸브", 0.3, "R", 1.5, "P"),
    ("CFA", "CB2 2P 10A", "MC7 9A", "유동팬 8대 (A)", 0.8, "S", 4.3, "M"),
    ("SV", "CB5 2P 10A", "SMPS 24V 20A", "측창 개폐기 2대", 0.5, "S", 2.6, "P"),
    ("CFB", "CB3 2P 10A", "MC8 9A", "유동팬 8대 (B)", 0.8, "T", 4.3, "M"),
    ("PNL", "CB7 2P 10A", "—", "반 내 팬·히터·콘센트", 0.2, "T", 1.0, "B"),
    ("CTL", "CB1 2P 10A", "UPS 1kVA", "PC·허브·SMPS 24V", 0.3, "T", 1.5, "B"),
]


def phase_sum() -> dict[str, float]:
    s = {"R": 0.0, "S": 0.0, "T": 0.0}
    for *_, kw, ph, amp, _sym in LOADS:
        for p in ph:
            s[p] += amp
    return s


def table(g: Svg, x, y, cols, rows, widths, row_h=26, head_fill="#eceff1", size=12):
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
DOOR_CLIMATE = ["배기팬", "천창", "측창", "차광", "유동팬", "포그", "냉방", "난방"]
DOOR_NFT = ["순환펌프", "원수보충", "칠러", "수온히터", "원액투입", "육묘관수", "예비", "예비"]
VENTS = ("천창", "측창", "차광")


def door() -> Path:
    g = Svg(1900, 1160, f"④ 제어반 문짝 배치도 — CP-1 ({ENCL})",
            "왼쪽 = 조작부(문짝 위쪽 1,000 mm) 확대, 축척 1 mm = 0.9 px · 가운데 = 전체 정면 · 표시등·스위치 Ø22, 비상정지 Ø40")
    k, ox, oy = 0.9, 80.0, 130.0

    def P(x, y):
        return ox + x * k, oy + y * k

    w, h = 800, 1000
    g.rect(ox, oy, w * k, h * k, fill=K["box"])
    g.line(ox, oy, ox + w * k, oy, stroke=C["wall"], sw=3)
    g.line(ox, oy, ox, oy + h * k, stroke=C["wall"], sw=3)
    g.line(ox + w * k, oy, ox + w * k, oy + h * k, stroke=C["wall"], sw=3)
    zig = " ".join(f"L{ox + i * w * k / 16:.1f},{oy + h * k + (8 if i % 2 else -8):.1f}" for i in range(17))
    g.path(f"M{ox},{oy + h * k} {zig}", stroke=C["wall"], sw=1.5)
    g.text(ox + w * k / 2, oy + h * k + 32, "이하 생략 — 하부: 흡기 필터 그릴 · 받침대 (가운데 전체 정면 참고)",
           size=11, fill=C["muted"], anchor="middle")
    for hy in (120, 760):
        g.rect(ox - 9, oy + hy * k - 22, 9, 44, fill="#90a4ae", stroke=C["wall"], sw=1)
    hx, hy = P(783, 925)
    g.rect(hx - 6, hy, 12, 70 * k, fill="#78909c", stroke=C["wall"], sw=1.2, rx=4)
    g.circle(hx, hy + 72 * k, 5, fill="#fff", stroke=C["wall"], sw=1.5)

    tx, ty = P(250, 25)
    g.rect(tx, ty, 300 * k, 40 * k, fill="#263238", rx=3)
    g.text(tx + 150 * k, ty + 24, "스마트팜 통합 제어반 CP-1", size=15, weight=700, fill="#fff", anchor="middle")

    def lamp(x, y, col, label, sub=""):
        cx, cy = P(x, y)
        g.circle(cx, cy, 14, fill="#b0bec5", stroke=C["wall"], sw=1.2)
        g.circle(cx, cy, 9.5, fill=col, stroke="#455a64", sw=1)
        g.text(cx, cy + 30, label, size=11.5, weight=600, anchor="middle")
        if sub:
            g.text(cx, cy + 44, sub, size=9.5, fill=C["muted"], anchor="middle")

    def knob(x, y, labels):
        cx, cy = P(x, y)
        g.circle(cx, cy, 14, fill="#b0bec5", stroke=C["wall"], sw=1.2)
        g.circle(cx, cy, 10, fill=K["black"])
        g.line(cx, cy, cx + 7, cy - 7, stroke="#fff", sw=3)
        for t, dx, dy in labels:
            g.text(cx + dx, cy + dy, t, size=9, anchor="middle")

    def pb(x, y, col, label):
        cx, cy = P(x, y)
        g.circle(cx, cy, 12, fill="#b0bec5", stroke=C["wall"], sw=1.2)
        g.circle(cx, cy, 8, fill=col)
        g.text(cx, cy + 25, label, size=9.5, anchor="middle")

    def plate(x, y, label):
        cx, cy = P(x, y)
        g.rect(cx - 39, cy - 12, 78, 24, fill="#fff", stroke="#78909c", sw=1, rx=2)
        g.text(cx, cy + 5, label, size=12, weight=700, anchor="middle")

    lamp(85, 140, K["white"], "전원", "WL AC220V")
    lamp(185, 140, "#66bb6a", "자동운전", "GL DC24V")
    lamp(285, 140, "#ef5350", "경보", "RL DC24V")
    cx, cy = P(385, 140)
    g.circle(cx, cy, 14, fill="#b0bec5", stroke=C["wall"], sw=1.2)
    g.circle(cx, cy, 10, fill=K["black"])
    g.text(cx, cy + 30, "부저 정지", size=11.5, weight=600, anchor="middle")
    g.text(cx, cy + 44, "PB 1a", size=9.5, fill=C["muted"], anchor="middle")
    bx, by = P(475, 140)
    g.circle(bx, by, 9, fill="#37474f")
    g.text(bx, by + 30, "부저", size=11.5, weight=600, anchor="middle")
    g.text(bx, by + 44, "BZ DC24V", size=9.5, fill=C["muted"], anchor="middle")
    ex, ey = P(660, 135)
    g.circle(ex, ey, 32, fill=K["yellow"], stroke=C["wall"], sw=1.2)
    g.circle(ex, ey, 20, fill=K["red"], stroke="#b71c1c", sw=2)
    g.text(ex, ey + 48, "비상정지", size=12, weight=700, fill=K["red"], anchor="middle")
    g.text(ex, ey + 62, "EMS 2b 잠금식", size=9.5, fill=C["muted"], anchor="middle")

    xs = [58 + i * 94 for i in range(8)]
    for top, title, names, col in ((235, "환경 제어", DOOR_CLIMATE, C["air"]),
                                   (590, "NFT 양액", DOOR_NFT, C["return"])):
        rx, ry = P(12, top)
        g.rect(rx, ry, 750 * k, 320 * k, fill="none", stroke=col, sw=1.5, rx=6, dash="7 4")
        g.rect(rx + 10, ry - 10, 80, 20, fill=K["box"])
        g.text(rx + 16, ry + 5, title, size=13, weight=700, fill=col)
        for x, name in zip(xs, names):
            plate(x, top + 45, name)
            if name == "예비":
                cx, cy = P(x, top + 115)
                g.circle(cx, cy, 12, fill="#cfd8dc", stroke="#90a4ae", sw=1)
                g.text(cx, cy + 4, "막음", size=8.5, fill=C["muted"], anchor="middle")
                continue
            if name in VENTS:
                op, cl = ("펼침", "걷음") if name == "차광" else ("열림", "닫힘")
                lamp(x - 22, top + 112, "#ffca28", op, "")
                lamp(x + 22, top + 112, "#ffa000", cl, "")
                knob(x, top + 205, [("수동", -22, -18), ("자동", 22, -18)])
                pb(x - 24, top + 275, "#43a047", op)
                pb(x + 24, top + 275, "#e53935", cl)
                continue
            lamp(x, top + 115, "#66bb6a", "운전", "")
            if name in ("유동팬", "원액투입"):
                knob(x, top + 205, [("정지", -20, -18), ("자동", 20, -18)])
            else:
                knob(x, top + 205, [("수동", -24, -11), ("정지", 0, -21), ("자동", 24, -11)])

    # 가운데: 전체 정면 (축척 0.25)
    s2, gx, gy = 0.25, 880.0, 150.0
    g.text(gx, gy - 14, "전체 정면", size=13, weight=700)
    g.rect(gx, gy, 1000 * s2, 1800 * s2, fill=K["box"], stroke=C["wall"], sw=2, rx=3)
    g.rect(gx, gy, 1000 * s2, 1000 * s2, fill="#fff3e0", stroke="#ef6c00", sw=1.2, dash="5 3")
    g.text(gx + 125, gy + 120, "조작부", size=11, fill="#ef6c00", anchor="middle")
    g.text(gx + 125, gy + 136, "(왼쪽 확대)", size=10, fill="#ef6c00", anchor="middle")
    fy = gy + 1500 * s2
    g.rect(gx + 30, fy, 140 * s2 * 4, 220 * s2, fill="#cfd8dc", stroke=C["wall"], sw=1)
    for i in range(5):
        g.line(gx + 34, fy + 8 + i * 10, gx + 26 + 140 * s2 * 4, fy + 8 + i * 10, stroke="#90a4ae", sw=1.5)
    g.text(gx + 100, fy + 220 * s2 + 14, "흡기 필터", size=9.5, fill=C["muted"], anchor="middle")
    g.rect(gx, gy + 1800 * s2, 1000 * s2, 100 * s2, fill="#90a4ae", stroke=C["wall"], sw=1.5)
    for (y1, y2, lab) in ((0, 1800, "1,800"), (1800, 1900, "100")):
        a, b = gy + y1 * s2, gy + y2 * s2
        g.line(gx + 270, a, gx + 270, b, stroke=C["muted"], sw=1)
        for yy in (a, b):
            g.line(gx + 265, yy, gx + 275, yy, stroke=C["muted"], sw=1)
        g.text(gx + 278, (a + b) / 2 + 4, lab, size=10, fill=C["muted"])
    g.text(gx + 125, gy + 1900 * s2 + 18, "받침대(채널 베이스)", size=10, fill=C["muted"], anchor="middle")
    g.text(gx, gy + 1900 * s2 + 44, "조작부 높이: 바닥에서", size=10, fill=C["muted"])
    g.text(gx, gy + 1900 * s2 + 58, "약 900~1,900 mm", size=10, fill=C["muted"])

    x0 = 1150
    g.text(x0, 140, "표시등·스위치 규격", size=16, weight=700)
    y = table(g, x0, 152, ["기호", "명칭", "규격"], [
        ["WL", "전원등", "백색 LED Ø22, AC 220 V"],
        ["GL", "자동운전등", "녹색 Ø22, DC 24 V — PC 정상 시 점등"],
        ["RL·BZ", "경보등·부저", "적색 Ø22 + 부저 Ø22, DC 24 V"],
        ["EMS", "비상정지", "적색 버섯형 Ø40, 2b, 돌려서 복귀"],
        ["GL", "장비 운전등", "녹색 Ø22, AC 220 V (MC 보조 a접점)"],
        ["SS", "선택 3단", "수동–정지–자동, Ø22"],
        ["SS", "선택 2단", "정지–자동 (유동팬·원액투입) / 수동–자동 (창)"],
        ["PB", "창 열림·닫힘", "녹·적 누름버튼 Ø22 (수동 위치에서만 동작, 차광 = 펼침·걷음)"],
        ["YL", "창 열림중·닫힘중", "황색 Ø22, AC 220 V"],
        ["SS", "육묘관수 3단", "수동 = 두 구역 밸브 함께 열림 (손으로 물 줄 때)"],
    ], [64, 130, 510], row_h=25)
    g.text(x0, y + 36, "선택스위치 동작", size=16, weight=700)
    y = table(g, x0, y + 48, ["위치", "동작"], [
        ["수동", "PC 와 무관하게 강제 운전 (비상정지·과부하·저저수위·인터록은 유효)"],
        ["정지", "운전 금지 — 정비할 때"],
        ["자동", "PC 명령(Modbus 릴레이)대로 운전 — 평소 위치"],
        ["창 수동", "열림·닫힘 버튼을 누르는 동안만 움직임 (손 떼면 정지)"],
    ], [70, 634], row_h=25)
    g.text(x0, y + 36, "설계 포인트", size=16, weight=700)
    notes = [
        "1. 원액투입은 수동 위치 없음 — 켜 둔 채 잊으면 EC·pH 과투입",
        "2. 순환펌프는 PC·통신이 죽어도 계속 운전 (릴레이 b접점, 페일세이프)",
        "3. 순환펌프는 저저수위면 수동 위치에서도 정지 (공운전 방지)",
        "4. 냉방·난방, 창 열림·닫힘은 서로 막아 동시 동작 불가",
        "5. 비상정지는 모든 MC 코일 전원 차단, PC·통신·기록은 유지",
        "6. 창은 수동 위치에서 버튼을 누르는 동안만 움직임 → 끼임·파손 방지",
        "7. 외함: 강판 분체도장 IP54 이상, 받침대 100 mm, 기계실 벽 앞 설치",
    ]
    for i, n in enumerate(notes):
        g.text(x0, y + 62 + i * 23, n, size=13)
    return g.save("4_panel_door.svg")


# =============================================================================
# 5. 내부 배치도
# =============================================================================
def inside() -> Path:
    k, ox, oy = 0.56, 110.0, 150.0
    g = Svg(1900, 1330, "⑤ 제어반 내부 배치도 — 외함 W1000, 취부판 940 × 1,700 mm",
            "문을 열고 앞에서 본 모습 · 축척 1 mm = 0.56 px · 회색 띠 = 배선 덕트 · 번호는 오른쪽 부품표")

    def X(v):
        return ox + v * k

    def Y(v):
        return oy + v * k

    g.rect(X(-30), Y(-30), 1000 * k, 1760 * k, fill=K["box"], stroke=C["wall"], sw=3, rx=6)
    g.rect(X(0), Y(0), 940 * k, 1700 * k, fill=K["plate"], stroke="#90a4ae", sw=1.5)

    def R(x, y, w, h, label, fill, n=None, size=10, sub=""):
        g.rect(X(x), Y(y), w * k, h * k, fill=fill, stroke=C["wall"], sw=1.1, rx=2)
        cy = Y(y) + h * k / 2 + (0 if sub else 4)
        if label:
            g.text(X(x) + w * k / 2, cy, label, size=size, weight=700, anchor="middle")
        if sub:
            g.text(X(x) + w * k / 2, cy + 13, sub, size=9, fill=C["muted"], anchor="middle")
        if n is not None:
            g.tag(X(x) + 2, Y(y) + 2, n)

    g.rect(X(0), Y(0), 60 * k, 1700 * k, fill=K["duct"], stroke="#90a4ae", sw=1)
    g.rect(X(880), Y(0), 60 * k, 1700 * k, fill=K["duct"], stroke="#90a4ae", sw=1)
    for yy in (0, 215, 485, 715, 935, 1215, 1430):
        g.rect(X(60), Y(yy), 820 * k, (60 if yy else 50) * k, fill=K["duct"], stroke="#90a4ae", sw=1)
    g.text(X(30), Y(850), "세로 덕트 (동력)", size=10, fill=C["muted"], anchor="middle", rotate=-90)
    g.text(X(910), Y(850), "세로 덕트 (신호·통신)", size=10, fill=C["muted"], anchor="middle", rotate=-90)
    for yy in (135, 380, 630, 855, 1100):
        g.line(X(70), Y(yy), X(870), Y(yy), stroke="#9e9e9e", sw=3)

    # 1열: 차단기
    R(75, 70, 72, 130, "SPD", K["brk"], 1, sub="4P")
    R(155, 70, 72, 130, "ELB", K["brk"], 2, sub="4P 50A")
    for i in range(7):
        R(240 + i * 37, 70, 35, 130, f"CB{i + 1}", K["brk"], 3 if i == 0 else None, size=8)
    R(505, 70, 54, 130, "CB8", K["brk"], None, size=8.5, sub="3P")
    g.rect(X(570), Y(70), 295 * k, 130 * k, fill=K["plate"], stroke="#90a4ae", sw=1, dash="4 3", rx=2)
    g.text(X(717), Y(140), "예비", size=9, fill=C["muted"], anchor="middle")

    # 2열: MMS + MC
    for i in range(11):
        R(75 + i * 54, 290, 50, 80, f"MMS{i + 1}", K["brk"], 4 if i == 0 else None, size=6.5)
    mcs = ["MC1"] + [f"MC{d}-{n}" for n in range(1, 5) for d in (2, 3)] + [f"MC{i}" for i in range(4, 12)]
    for i, nm in enumerate(mcs):
        R(75 + i * 46, 385, 43, 85, nm, K["mc"], 5 if i == 0 else None, size=5.5 if "-" in nm else 7)
    g.text(X(470), Y(519), "MC2-n·3-n = 천창 n번 모터 정·역(모터마다, 리밋 개별) · MC10·11 = 차광커튼 정·역 (기계식 인터록)",
           size=8.5, fill=C["muted"], anchor="middle")

    # 3열: 전원 · 보조계전기 · 퓨즈
    R(75, 560, 95, 140, "SMPS", K["io"], 6, sub="24V 5A")
    R(180, 560, 125, 140, "SMPS", K["io"], None, sub="24V 20A")
    for i, nm in enumerate(["RY-C", "RY-H", "RY-BZ", "RY-LL", "RY-AO", "RY-AC", "RY-BO", "RY-BC", "RY-RO", "RY-RC"]):
        R(318 + i * 29, 590, 26, 90, nm, K["mc"], 7 if i == 0 else None, size=5.5)
    R(612, 575, 50, 120, "WDR", "#ffebee", 22, size=8, sub="감시")
    g.text(X(460), Y(578), "보조 계전기", size=8.5, fill=C["muted"], anchor="middle")
    for i in range(10):
        R(680 + i * 17, 590, 14, 90, "", K["tb"], None)
    g.tag(X(684), Y(592), 8)
    g.text(X(765), Y(695) + 8, "F1–F10", size=8.5, fill=C["muted"], anchor="middle")

    # 4열: Modbus I/O
    for i in range(4):
        R(75 + i * 123, 790, 115, 130, f"릴레이 #{10 + i}", K["io"], 9 if i == 0 else None, size=9, sub="RO 8")
    R(568, 790, 80, 130, "입력 #3", K["io"], 10, size=8.5, sub="DI/AI")
    R(656, 790, 80, 130, "입력 #4", K["io"], None, size=8.5, sub="DI 8 리밋")
    R(745, 790, 30, 130, "", K["io"], 11)
    R(783, 790, 82, 130, "변환", K["io"], 12, size=8.5)

    # 5열: PC · 허브 · 온도조절기 · 콘센트
    R(75, 1010, 240, 190, "산업용 PC", K["pc"], 13, size=11, sub="팬리스 · Docker")
    R(330, 1010, 140, 80, "허브", K["pc"], 14, sub="5포트")
    R(480, 1010, 385, 40, "LED 조명", K["pc"], None, size=8.5)
    R(330, 1110, 65, 90, "TH", K["io"], 15)
    R(405, 1110, 65, 90, "콘센트", K["io"], None, size=8)
    R(480, 1070, 385, 130, "", K["plate"], None)
    g.text(X(672), Y(1140), "도면함", size=10, fill=C["muted"], anchor="middle")

    # 6열: UPS · 결로방지 히터
    R(75, 1290, 240, 130, "UPS 1kVA", K["pc"], 16, size=10, sub="선반 위")
    R(330, 1330, 180, 60, "결로방지 히터", "#ffebee", 17, size=8.5)

    # 7열: 단자대 · 접지
    R(75, 1500, 420, 70, "TB1 동력 단자대", K["tb"], 18, size=9.5)
    R(505, 1500, 280, 70, "TB2 신호", K["tb"], 19, size=9.5)
    R(795, 1500, 70, 70, "PE", "#c8e6c9", 20, size=9)
    g.text(X(470), Y(1645), "케이블 정리 공간 (하부 글랜드 인입)", size=10, fill=C["muted"], anchor="middle")

    # 측면 배기팬
    g.rect(X(970) + 8, Y(40), 16, 110, fill="#cfd8dc", stroke=C["wall"], sw=1.2)
    g.tag(X(970) + 16, Y(40) - 12, 21)
    g.text(X(970) + 16, Y(40) + 128, "배기팬", size=10, fill=C["muted"], anchor="middle")

    x0 = 700
    g.text(x0, 140, "내부 부품표", size=16, weight=700)
    end = table(g, x0, 152, ["번호", "부품", "규격(예시) · 수량"], [
        ["1", "서지 보호기 SPD", "4P · 1"],
        ["2", "누전차단기 ELB (주차단기)", "4P 50A 30mA · 1"],
        ["3", "분기 차단기 CB1–CB8", "2P 10A ×6, 2P 20A ×1, 3P 10A ×1"],
        ["4", "전동기 보호 차단기 MMS1–11", "1.6–2.5A ×4 · 1–1.6A ×5 · 4–6.3A · 2.5–4A"],
        ["5", "전자접촉기 MC", "9A ×15 (천창 MC2-1~4·3-1~4, MC4–8·10·11), 12A, 18A, 인터록 ×5"],
        ["6", "직류 전원 SMPS", "24V 5A (제어) · 24V 20A (측창 개폐기)"],
        ["7", "보조 계전기", "RY-C·H·BZ·LL (2c), RY-AO·AC·BO·BC (DC 10A 2c), RY-RO·RC (4c)"],
        ["8", "퓨즈 단자 F1–F8", "제어 2A · 24V 1A · 원액펌프 2A ×4 · 측창 10A ×2 (+관수밸브 2A ×2)"],
        ["9", "Modbus 릴레이 모듈 #10–#13", "RS485, RO 8점, 통신 감시 기능 필수 · 4"],
        ["10", "입력 모듈 #3 · #4", "#3 DI 4 + AI 1 (플로트 3 · 유량) · #4 DI 8 (천창 리밋)"],
        ["11", "RS485 서지 보호기", "2선용 · 1"],
        ["12", "USB–RS485 변환기", "절연형 · 1"],
        ["13", "산업용 PC", "팬리스 4코어, 8GB, SSD 256GB · 1"],
        ["14", "스위칭 허브", "5포트 · 1"],
        ["15", "온도조절기 TH", "반 내 35℃ 배기팬 ON / 5℃ 히터 ON"],
        ["16", "UPS", "1kVA 정현파 (PC·허브·제어 SMPS) · 1"],
        ["17", "결로 방지 히터", "100W · 선택"],
        ["18", "동력 단자대 TB1", "16㎟·4㎟·2.5㎟ 단자, 약 60점"],
        ["19", "신호 단자대 TB2", "1.5㎟ 이하, 약 80점"],
        ["20", "접지 바 PE", "외함·문짝·차폐선 접지"],
        ["21", "필터팬 (흡기 문짝·배기 측면)", "Ø150급 AC220V · 1 세트"],
        ["22", "통신 감시 릴레이 WDR", "펄스 감시형 · 하트비트 RY13-0 끊기면 모듈 COM 차단"],
    ], [50, 290, 420], row_h=25, size=12)
    y = end + 40
    g.text(x0, y, "배선 원칙", size=16, weight=700)
    for i, n in enumerate([
        "1. 동력선(왼쪽 덕트)과 신호·RS485(오른쪽 덕트)를 나눠 노이즈를 막는다",
        "2. 전선 색(KEC): L1 갈 · L2 흑 · L3 회 · N 청 · PE 녹황 · DC24V+ 적 · 0V 청",
        "3. RS485 는 차폐 꼬임선, 차폐는 제어반 쪽 한 점만 접지, 끝단 120 Ω",
        "4. 모든 전선 양 끝에 선 번호 튜브, 단자대에는 단자 번호",
        "5. 덕트 점유율 60 % 이하, 릴레이 #13 의 예비 7점은 보온커튼 등 증설용",
        "6. 하부 글랜드: 동력 PG29 ×4 · PG21 ×10, 신호 PG16 ×12, 예비 PG13.5 ×6",
    ]):
        g.text(x0, y + 28 + i * 23, n, size=13)
    return g.save("5_panel_inside.svg")


# =============================================================================
# 6. 동력 단선도 + 제어 회로
# =============================================================================
def circuit() -> Path:
    g = Svg(1800, 1460, "⑥ 동력 단선도 + 제어 회로",
            "3상 4선 380/220 V 60 Hz · 부하 kW·전류는 예시값(장비 명판 값으로 다시 계산) · 릴레이 번호는 config.yaml 과 같음")

    bx = 450
    g.text(bx, 108, "분전반에서 인입 3φ4W 380/220V · 16㎟", size=12, weight=600, anchor="middle")
    g.line(bx, 115, bx, 330, stroke=C["power"], sw=3)
    g.line(bx, 160, bx + 60, 160, stroke=C["power"], sw=2)
    g.rect(bx + 60, 146, 60, 28, fill=K["brk"], stroke=C["wall"], sw=1.2)
    g.text(bx + 90, 165, "SPD", size=11, weight=700, anchor="middle")
    g.line(bx + 120, 160, bx + 140, 160, stroke=C["wall"], sw=1.5)
    for i in range(3):
        g.line(bx + 132 + i * 5, 166 + i * 4, bx + 148 - i * 5, 166 + i * 4, stroke=C["wall"], sw=1.5)
    g.line(bx + 140, 160, bx + 140, 166, stroke=C["wall"], sw=1.5)
    g.rect(bx - 40, 210, 80, 46, fill=K["brk"], stroke=C["wall"], sw=1.5)
    g.text(bx, 230, "ELB 4P", size=12, weight=700, anchor="middle")
    g.text(bx, 247, "50A 30mA", size=11, anchor="middle")
    xs = [70 + i * 67 for i in range(len(LOADS))]
    g.line(xs[0] - 20, 330, xs[-1] + 20, 330, stroke=C["power"], sw=5)
    g.text(xs[-1] - 30, 318, "모선 R·S·T·N", size=11, fill=C["muted"])
    for x, (code, prot, sw_, name, kw, ph, amp, sym) in zip(xs, LOADS):
        g.line(x, 330, x, 590, stroke=C["power"], sw=2)
        g.circle(x, 330, 4, fill=C["power"])
        g.rect(x - 28, 365, 56, 34, fill=K["brk"], stroke=C["wall"], sw=1.2)
        g.text(x, 387, prot.split()[0], size=10, weight=700, anchor="middle")
        if sw_ != "—":
            fill = K["mc"] if sw_.startswith("MC") else K["pc"]
            lab = sw_.split()[0] if sw_.startswith(("MC", "UPS", "SMPS")) else "RY#10"
            if lab.startswith("MC2"):
                lab = "MC2·3×4"
            g.rect(x - 28, 440, 56, 34, fill=fill, stroke=C["wall"], sw=1.2)
            g.text(x, 462, lab, size=10, weight=700, anchor="middle")
        if sym in "MH":
            g.circle(x, 610, 21, fill="#fff", stroke=C["wall"], sw=1.6)
            g.text(x, 616, sym, size=15, weight=700, anchor="middle")
        else:
            g.rect(x - 23, 590, 46, 40, fill="#fff", stroke=C["wall"], sw=1.6, rx=4)
            g.text(x, 615, "부하", size=10.5, anchor="middle")
        g.text(x, 652, code, size=11, weight=700, anchor="middle")
        g.text(x, 668, ph, size=11, fill=C["power"], weight=700, anchor="middle")
    hx = 760
    g.rect(hx - 75, 112, 160, 74, fill="#fff", stroke=C["heat"], sw=1.5, dash="6 4", rx=6)
    g.text(hx + 5, 136, "히트펌프 4대", size=12, weight=700, fill=C["heat"], anchor="middle")
    g.text(hx + 5, 153, "동력: 분전반 별도 회로", size=10, fill=C["muted"], anchor="middle")
    g.text(hx + 5, 168, "제어반은 무전압 접점만", size=10, fill=C["muted"], anchor="middle")

    rows = [[code, prot, sw_, name, f"{kw:g}", ph, f"{amp:g}"] for code, prot, sw_, name, kw, ph, amp, _ in LOADS]
    end = table(g, 40, 700, ["기호", "보호기", "개폐기", "부하 (kW)", "kW", "상", "A"], rows,
                [48, 150, 140, 160, 42, 44, 40], row_h=25, size=11)
    ps = phase_sum()
    total_kw = sum(r[4] for r in LOADS)
    g.text(40, end + 26, f"상별 전류(추정): R {ps['R']:.1f} A · S {ps['S']:.1f} A · T {ps['T']:.1f} A  "
                         f"/ 합계 약 {total_kw:.1f} kW", size=13, weight=700)
    g.text(40, end + 48, "→ 상 불평형 약 8 %. 천창·차광 모터는 움직일 때만 돌아 실제 최대는 더 낮음.", size=12)
    g.text(40, end + 68, "→ ELB 4P 50A, 주 간선 16㎟ (최대 상 약 36 A × 1.25 + 증설 여유).", size=12)
    g.text(40, end + 88, "→ 분기 2.5㎟(칠러 4㎟), 제어 1.5㎟, 신호 0.75㎟ 차폐선. 거리·전압강하로 다시 확인.", size=12)
    g.text(40, end + 116, "히트펌프(난방 150~250 kW급)는 별도 — 수전(한전 계약) 용량을 먼저 확인할 것", size=12,
           weight=700, fill=C["heat"])

    # ---------------- 제어 회로 (사다리도) ----------------
    L, N = 930, 1740

    def wire(x1, y1, x2, y2):
        g.line(x1, y1, x2, y2, stroke=C["text"], sw=1.6)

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

    def rung(y, title, ry, inter=(), aux="MMS 보조a", out="MC", lamp="운전등", ry_nc=False, ry_sub="",
             manual="SS 수동", pb=False):
        g.text(L + 10, y - 34, title, size=12, weight=700, fill=C["ctrl"])
        wire(L, y, N, y)
        dot(L, y)
        contact(985, y, "EMS", nc=True)
        wire(1025, y, 1025, y + 46)
        wire(1025, y + 46, 1205, y + 46)
        wire(1205, y, 1205, y + 46)
        dot(1025, y)
        dot(1205, y)
        if pb:
            contact(1075, y, "SS 수동")
            contact(1150, y, manual, pb=True)
        else:
            contact(1110, y, manual)
        contact(1065, y + 46, "SS 자동")
        contact(1150, y + 46, ry, nc=ry_nc, sub=ry_sub)
        x = 1265
        for lab, nc in inter:
            contact(x, y, lab, nc=nc)
            x += 75
        if aux:
            contact(1425, y, aux)
        coil(1560, y, out)
        if lamp:
            wire(1500, y, 1500, y + 46)
            wire(1500, y + 46, 1680, y + 46)
            wire(1680, y, 1680, y + 46)
            dot(1500, y)
            dot(1680, y)
            coil(1590, y + 46, lamp, kind="lamp")

    rails(150, 920, "L (F1 2A)", "N", C["power"])
    g.text(L, 128, "AC 220 V 제어 회로", size=14, weight=700)
    rung(195, "(a) 배기팬 — 포그·유동팬·칠러·수온히터도 같은 모양", "RY10-0", aux="MMS1–4 보조a", out="MC1")
    rung(320, "(b) NFT 순환펌프 — 페일세이프", "RY11-0", inter=[("RY-LL", False)],
         aux="MMS10 보조a", out="MC5", ry_nc=True, ry_sub="b접점")
    rung(445, "(c) 냉방 — 히트펌프 외부입력 (난방 RY-H 도 같은 모양)", "RY10-1", inter=[("RY-H", True)],
         aux="", out="RY-C")
    rung(570, "(d) 천창 열림 지령 → RY-RO (4c) — 수동은 버튼 누르는 동안만 (닫힘 RY-RC 도 같은 모양)", "RY11-6",
         inter=[("RY-RC", True)], aux="", out="RY-RO", lamp="열림중", manual="PB 열림", pb=True)
    g.text(L + 10, 661, "(e) 천창 n번 모터 열림 (n = 1~4, 모터마다 따로) — 리밋에 닿으면 그 모터만 정지",
           size=12, weight=700, fill=C["ctrl"])
    wire(L, 695, N, 695)
    dot(L, 695)
    contact(985, 695, "EMS", nc=True)
    contact(1110, 695, "RY-RO n")
    contact(1220, 695, "LS-O n", nc=True, sub="열림 리밋")
    contact(1320, 695, "MC3-n", nc=True)
    contact(1425, 695, "MMS n 보조a")
    coil(1560, 695, "MC2-n")
    g.text(L + 10, 748, "     닫힘: EMS → RY-RC n → LS-C n(b) → MC2-n(b) → MMS 보조a → MC3-n.  리밋 a접점 8개 → 입력 #4 (도달 확인)",
           size=11.5, fill=C["ctrl"])
    g.text(L + 10, 786, "(f) 측창 북·남 (DC 24 V 개폐기, 따로 제어): 북 RY12-0/1 → RY-AO/AC, 남 RY12-2/3 → RY-BO/BC.",
           size=12, weight=700, fill=C["ctrl"])
    g.text(L + 10, 804, "     접점으로 모터 극성을 바꿔 정·역 운전, 열림·닫힘은 서로 b접점으로 막음. 수동 버튼은 북·남 함께 동작",
           size=12, weight=700, fill=C["ctrl"])
    g.text(L + 10, 822, "(f') 차광커튼: RY12-4·5 → MC10·MC11 정·역 — (d)(e)와 같은 회로 (MMS11 보조a, 펼침중·걷음중 등)",
           size=12, weight=700, fill=C["ctrl"])
    g.text(L + 10, 840, "     육묘 관수 밸브: RY12-6·7 → AC 220 V 전자밸브 직결 (퓨즈 2A), 선택스위치 수동 = 두 밸브 함께 열림",
           size=12, weight=700, fill=C["ctrl"])
    g.text(L + 10, 862, "(g) 전원등", size=12, weight=700, fill=C["ctrl"])
    wire(L, 885, N, 885)
    dot(L, 885)
    coil(1335, 885, "WL", kind="lamp")

    rails(1015, 1430, "+24V", "0V", C["ctrl"])
    g.text(L, 990, "DC 24 V 경보·표시 회로", size=14, weight=700)
    g.text(L + 10, 1041, "(h) 저저수위 플로트 → RY-LL (물 있으면 ON, 단선돼도 안전 쪽)", size=12, weight=700,
           fill=C["ctrl"])
    wire(L, 1085, N, 1085)
    dot(L, 1085)
    contact(1150, 1085, "LLS 플로트")
    coil(1560, 1085, "RY-LL")
    g.text(L + 10, 1135, "(i) 경보: PC 경보 출력 · 저저수위 → 경보등·부저", size=12, weight=700, fill=C["ctrl"])
    y = 1180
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
    wire(1240, y, N, y)
    coil(1560, y, "RL 경보등", kind="lamp")
    wire(1240, y + 46, N, y + 46)
    contact(1340, y + 46, "RY-BZ", nc=True)
    coil(1560, y + 46, "부저", kind="bz")
    wire(1240, y + 92, N, y + 92)
    contact(1310, y + 92, "PB 부저정지", pb=True)
    wire(1280, y + 92, 1280, y + 128)
    wire(1280, y + 128, 1400, y + 128)
    wire(1400, y + 92, 1400, y + 128)
    dot(1280, y + 92)
    dot(1400, y + 92)
    contact(1340, y + 128, "RY-BZ")
    coil(1560, y + 92, "RY-BZ")
    g.text(L + 10, 1375, "(j) 자동운전등: PC 가 10초마다 켬. 통신 끊기면 모듈 감시 기능·WDR 이 꺼서 소등", size=12,
           weight=700, fill=C["ctrl"])
    wire(L, 1418, N, 1418)
    dot(L, 1418)
    contact(1150, 1418, "RY11-5")
    coil(1560, 1418, "GL 자동운전", kind="lamp")

    notes = ["(b) RY-LL = 저저수위 플로트 보조계전기. 물 없으면 수동 위치에서도 정지(공운전 방지)",
             "(b) RY11-0 은 b접점: PC·통신·전원이 죽어 코일이 꺼지면 접점이 닫혀 펌프는 계속 돎",
             "(c) RY-C·RY-H 의 a접점 → 히트펌프 실내기 외부운전 단자 (4대 병렬). 서로 b접점으로 막음",
             "(d)(e) 천창 모터마다 MC 쌍(MC2-n 열림·MC3-n 닫힘, 기계식 인터록) + 외부 리밋 LS-O n·LS-C n (1a1b)",
             "      b접점 = 그 모터 MC 코일 차단(하드웨어 정지) · a접점 = 입력 #4 → 프로그램이 도달 확인, 미도달·동시 눌림 경보",
             "(k) WDR 통신 감시 릴레이: RY13-0 하트비트 펄스가 끊기면 릴레이 모듈 #10–#13 공통(COM) 전원 차단",
             "      → 모듈 watchdog 이 없거나 고장 나도 자동 출력이 꺼짐. 순환펌프 b접점 회로는 WDR 을 거치지 않음(계속 운전)"]
    for i, n in enumerate(notes):
        g.text(40, end + 160 + i * 22, n, size=11.5)
    return g.save("6_power_circuit.svg")


if __name__ == "__main__":
    for f in (door, inside, circuit):
        print(f())
