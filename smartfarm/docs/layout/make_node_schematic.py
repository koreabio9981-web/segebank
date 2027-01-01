"""도면 ⑦ 사람 감지 노드 회로도 (ATmega2560 + RD-03D + MAX485).

    cd docs/layout && python make_node_schematic.py   → 7_node_schematic.svg

부품 기호는 docs/bom/RD-03D_node_partlist.xlsx, 핀 번호는 firmware/rd03d_node/rd03d_node.ino 와 같다.
"""
from __future__ import annotations

from pathlib import Path

from make_layout import C, Svg

PWR, SIG, BUS, GNDC = C["power"], C["ctrl"], C["rs485"], C["wall"]


def main() -> Path:
    g = Svg(1800, 1180, "⑦ 사람 감지 노드 회로도 — ATmega2560 + RD-03D + RS485",
            "부품 기호 = 파트 리스트(RD-03D_node_partlist.xlsx) · 핀 번호 = 펌웨어(rd03d_node.ino) · "
            "같은 이름의 전원 표시(+5V·+3V3·GND)는 서로 연결됨")

    def wire(pts, col=SIG, sw=1.8):
        d = "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)
        g.path(d, stroke=col, sw=sw)

    def dot(x, y, col=SIG):
        g.circle(x, y, 3.8, fill=col)

    def gnd(x, y):
        g.line(x, y, x, y + 12, stroke=GNDC, sw=1.6)
        for i, w in enumerate((14, 9, 4)):
            g.line(x - w, y + 12 + i * 4, x + w, y + 12 + i * 4, stroke=GNDC, sw=1.6)

    def flag(x, y, name, col=PWR, up=True):
        yy = y - 14 if up else y + 14
        g.line(x, y, x, yy, stroke=col, sw=1.8)
        g.line(x - 10, yy, x + 10, yy, stroke=col, sw=2.4)
        g.text(x, yy - 6 if up else yy + 16, name, size=12, weight=700, fill=col, anchor="middle")

    def label(x, y, name, col=BUS, right=True):
        """네트 이름표 (같은 이름끼리 연결)."""
        w = 9 * len(name) + 14
        x0 = x if right else x - w
        g.path(f"M{x0},{y - 10} L{x0 + w - 8},{y - 10} L{x0 + w},{y} L{x0 + w - 8},{y + 10} L{x0},{y + 10} Z"
               if right else
               f"M{x0 + 8},{y - 10} L{x0 + w},{y - 10} L{x0 + w},{y + 10} L{x0 + 8},{y + 10} L{x0},{y} Z",
               stroke=col, sw=1.4, fill="#fff")
        g.text(x0 + w / 2 + (-3 if right else 3), y + 4, name, size=10.5, weight=700, fill=col, anchor="middle")

    def chip(x, y, w, h, ref, name, left=(), right=(), fill="#fafafa", pitch=38):
        """부품 상자. left/right = 핀 이름 목록 → 핀 끝 좌표 dict 반환."""
        g.rect(x, y, w, h, fill=fill, stroke=C["wall"], sw=1.8, rx=4)
        g.text(x + w / 2, y - 24, ref, size=14, weight=700, anchor="middle")
        g.text(x + w / 2, y - 8, name, size=11, fill=C["muted"], anchor="middle")
        pins = {}
        for i, p in enumerate(left):
            py = y + 30 + i * pitch
            g.line(x - 28, py, x, py, stroke=C["wall"], sw=1.6)
            g.text(x + 6, py + 4, p, size=11, anchor="start")
            pins[p] = (x - 28, py)
        for i, p in enumerate(right):
            py = y + 30 + i * pitch
            g.line(x + w, py, x + w + 28, py, stroke=C["wall"], sw=1.6)
            g.text(x + w - 6, py + 4, p, size=11, anchor="end")
            pins[p] = (x + w + 28, py)
        return pins

    def two(x, y, w, h, ref, val, vertical=False, fill="#fff"):
        """2단자 부품(퓨즈·저항) 상자."""
        g.rect(x, y, w, h, fill=fill, stroke=C["wall"], sw=1.6, rx=3)
        if vertical:
            g.text(x + w + 8, y + h / 2 - 2, ref, size=12, weight=700)
            g.text(x + w + 8, y + h / 2 + 13, val, size=10.5, fill=C["muted"])
        else:
            g.text(x + w / 2, y - 8, ref, size=12, weight=700, anchor="middle")
            g.text(x + w / 2, y + h + 15, val, size=10.5, fill=C["muted"], anchor="middle")

    def diode(x, y, ref, val, horizontal=True, col=C["wall"], left=False):
        """다이오드: horizontal = 왼→오 순방향(left=True 면 오→왼), 아니면 아래→위(캐소드 위)."""
        if horizontal and left:
            g.path(f"M{x + 20},{y - 11} L{x},{y} L{x + 20},{y + 11} Z", stroke=col, sw=1.6, fill="#fff")
            g.line(x, y - 11, x, y + 11, stroke=col, sw=2)
            g.text(x + 10, y - 18, ref, size=12, weight=700, anchor="middle")
            g.text(x + 10, y + 28, val, size=10.5, fill=C["muted"], anchor="middle")
        elif horizontal:
            g.path(f"M{x},{y - 11} L{x + 20},{y} L{x},{y + 11} Z", stroke=col, sw=1.6, fill="#fff")
            g.line(x + 20, y - 11, x + 20, y + 11, stroke=col, sw=2)
            g.text(x + 10, y - 18, ref, size=12, weight=700, anchor="middle")
            g.text(x + 10, y + 28, val, size=10.5, fill=C["muted"], anchor="middle")
        else:
            g.path(f"M{x - 11},{y} L{x},{y - 20} L{x + 11},{y} Z", stroke=col, sw=1.6, fill="#fff")
            g.line(x - 11, y - 20, x + 11, y - 20, stroke=col, sw=2)
            g.text(x + 16, y - 10, ref, size=12, weight=700)
            g.text(x + 16, y + 5, val, size=10.5, fill=C["muted"])

    def cap(x, y, ref, val):
        """세로 콘덴서 (위 = +). y = 위 단자."""
        g.line(x, y, x, y + 16, stroke=C["wall"], sw=1.6)
        g.line(x - 13, y + 16, x + 13, y + 16, stroke=C["wall"], sw=2.4)
        g.path(f"M{x - 13},{y + 28} Q{x},{y + 20} {x + 13},{y + 28}", stroke=C["wall"], sw=2.4)
        g.line(x, y + 25, x, y + 40, stroke=C["wall"], sw=1.6)
        g.text(x - 18, y + 14, "+", size=11, anchor="middle")
        g.text(x + 18, y + 18, ref, size=12, weight=700)
        g.text(x + 18, y + 33, val, size=10.5, fill=C["muted"])
        return y + 40

    # ---------------- ① 전원부 ----------------
    g.rect(30, 100, 820, 330, fill="none", stroke=PWR, sw=1.2, rx=8, dash="6 4")
    g.text(44, 122, "① 전원 입력·보호·5 V / 3.3 V", size=14, weight=700, fill=PWR)
    j = chip(70, 170, 90, 210, "J1", "플러그 단자 5P", right=["1 +24V", "2 0V", "3 A", "4 B", "5 SH"], pitch=38)
    y24 = j["1 +24V"][1]
    two(215, y24 - 12, 60, 24, "F1", "PTC 0.5A")
    wire([j["1 +24V"], (215, y24)], PWR)
    wire([(275, y24), (320, y24)], PWR)
    diode(320, y24, "D1", "SS34")
    wire([(340, y24), (420, y24)], PWR)
    dot(420, y24, PWR)
    # TVS1 (캐소드 위) · C1
    wire([(420, y24), (420, y24 + 50)], PWR)
    diode(420, y24 + 80, "TVS1", "SMBJ33A", horizontal=False, col=PWR)
    wire([(420, y24 + 80), (420, y24 + 100)], GNDC)
    gnd(420, y24 + 100)
    wire([(420, y24), (480, y24)], PWR)
    dot(480, y24, PWR)
    bot = cap(480, y24 + 30, "C1", "470µF 35V")
    wire([(480, y24), (480, y24 + 30)], PWR)
    gnd(480, bot)
    u1 = chip(590, 180, 120, 110, "U1", "DC-DC 24→5 V 2 A", left=["IN+", "IN-"], right=["OUT+", "OUT-"], pitch=48)
    wire([(480, y24), (u1["IN+"][0], y24), u1["IN+"]], PWR)
    wire([u1["IN-"], (u1["IN-"][0], u1["IN-"][1] + 20)], GNDC)
    gnd(u1["IN-"][0], u1["IN-"][1] + 20)
    o5 = u1["OUT+"]
    wire([o5, (830, o5[1])], PWR)
    flag(830, o5[1], "+5V")
    dot(790, o5[1], PWR)
    wire([(790, o5[1]), (790, o5[1] + 30)], PWR)
    gnd(790, cap(790, o5[1] + 30, "C2", "220µF"))
    wire([u1["OUT-"], (u1["OUT-"][0] + 10, u1["OUT-"][1]), (u1["OUT-"][0] + 10, u1["OUT-"][1] + 60)], GNDC)
    gnd(u1["OUT-"][0] + 10, u1["OUT-"][1] + 60)
    # J1-2 0V
    wire([j["2 0V"], (190, j["2 0V"][1]), (190, j["2 0V"][1] + 14)], GNDC)
    gnd(190, j["2 0V"][1] + 14)
    label(j["3 A"][0] + 40, j["3 A"][1], "RS485_A")
    wire([j["3 A"], (j["3 A"][0] + 40, j["3 A"][1])], BUS)
    label(j["4 B"][0] + 40, j["4 B"][1], "RS485_B")
    wire([j["4 B"], (j["4 B"][0] + 40, j["4 B"][1])], BUS)
    g.text(j["5 SH"][0] + 8, j["5 SH"][1] + 4, "노드 쪽 연결 안 함 (차폐는 제어반 한 점 접지)", size=10.5, fill=C["muted"])
    # U5 3.3 V
    u5 = chip(600, 355, 110, 50, "U5", "AMS1117-3.3", left=["IN"], right=["OUT"], pitch=38)
    g.text(655, 400, "GND", size=10, fill=C["muted"], anchor="middle")
    flag(u5["IN"][0], u5["IN"][1], "+5V")
    flag(u5["OUT"][0] + 20, u5["OUT"][1], "+3V3", col="#ef6c00")
    wire([u5["OUT"], (u5["OUT"][0] + 20, u5["OUT"][1])], "#ef6c00")
    wire([(655, 405), (655, 412)], GNDC)
    gnd(655, 412)

    # ---------------- ② MCU ----------------
    g.rect(30, 460, 820, 470, fill="none", stroke=SIG, sw=1.2, rx=8, dash="6 4")
    g.text(44, 482, "② 제어 — ATmega2560 (Mega 2560 PRO)", size=14, weight=700, fill=SIG)
    u2 = chip(430, 560, 230, 300, "U2", "ATmega2560 16 MHz", left=["5V", "GND", "D13"],
              right=["TX1 (18)", "RX1 (19)", "TX2 (16)", "RX2 (17)"], fill="#e8eaf6", pitch=62)
    g.text(545, 820, "USB (CH340) — 업로드·점검 115200", size=10.5, fill=C["muted"], anchor="middle")
    g.text(545, 840, "VIN 사용 안 함 (24 V 금지)", size=10.5, fill=PWR, anchor="middle", weight=700)
    flag(u2["5V"][0] - 20, u2["5V"][1], "+5V")
    wire([u2["5V"], (u2["5V"][0] - 20, u2["5V"][1])], PWR)
    wire([u2["GND"], (u2["GND"][0] - 20, u2["GND"][1]), (u2["GND"][0] - 20, u2["GND"][1] + 10)], GNDC)
    gnd(u2["GND"][0] - 20, u2["GND"][1] + 10)
    # 상태 LED
    dy = u2["D13"][1]
    two(250, dy - 11, 60, 22, "R2", "1 kΩ")
    wire([u2["D13"], (310, dy)], SIG)
    wire([(250, dy), (200, dy)], SIG)
    diode(180, dy, "D2", "LED 녹", left=True)
    wire([(180, dy), (120, dy), (120, dy + 20)], GNDC)
    gnd(120, dy + 20)

    # ---------------- ③ 레이더 · 레벨 변환 ----------------
    g.rect(880, 100, 890, 470, fill="none", stroke="#ef6c00", sw=1.2, rx=8, dash="6 4")
    g.text(894, 122, "③ 레이더 RD-03D (UART 3.3 V, 256000 bps) · 레벨 변환", size=14, weight=700, fill="#ef6c00")
    u3 = chip(1060, 190, 180, 200, "U3", "레벨 변환 BSS138", left=["HV", "GND", "HV1", "HV2"],
              right=["LV", "GND ", "LV1", "LV2"], pitch=44)
    m1 = chip(1480, 190, 200, 200, "M1", "RD-03D 24 GHz", left=["5V", "GND", "TX", "RX"], fill="#fff3e0", pitch=44)
    flag(u3["HV"][0] - 20, u3["HV"][1], "+5V")
    wire([u3["HV"], (u3["HV"][0] - 20, u3["HV"][1])], PWR)
    flag(u3["LV"][0] + 20, u3["LV"][1], "+3V3", col="#ef6c00")
    wire([u3["LV"], (u3["LV"][0] + 20, u3["LV"][1])], "#ef6c00")
    for p, dx in ((u3["GND"], -20), (u3["GND "], 20)):
        wire([p, (p[0] + dx, p[1]), (p[0] + dx, p[1] + 8)], GNDC)
        gnd(p[0] + dx, p[1] + 8)
    flag(m1["5V"][0] - 30, m1["5V"][1], "+5V")
    wire([m1["5V"], (m1["5V"][0] - 30, m1["5V"][1])], PWR)
    wire([m1["GND"], (m1["GND"][0] - 30, m1["GND"][1]), (m1["GND"][0] - 30, m1["GND"][1] + 8)], GNDC)
    gnd(m1["GND"][0] - 30, m1["GND"][1] + 8)
    # 레이더 TX → LV1, LV2 → 레이더 RX
    wire([m1["TX"], (1380, m1["TX"][1]), (1380, u3["LV1"][1]), u3["LV1"]], "#ef6c00")
    wire([u3["LV2"], (1400, u3["LV2"][1]), (1400, m1["RX"][1]), m1["RX"]], "#ef6c00")
    g.text(1310, u3["LV1"][1] - 6, "레이더 TX →", size=10.5, fill="#ef6c00")
    g.text(1310, u3["LV2"][1] - 6, "→ 레이더 RX", size=10.5, fill="#ef6c00")
    g.text(1480, 450, "함체 앞면은 플라스틱 · 안테나 앞 금속 금지", size=11, fill=C["muted"])
    g.text(1480, 470, "핀 배열·커넥터 피치는 실물 확인", size=11, fill=C["muted"])
    # MCU ↔ 레벨 변환
    wire([u2["RX1 (19)"], (730, u2["RX1 (19)"][1]), (730, 438), (872, 438), (872, u3["HV1"][1]), u3["HV1"]], SIG)
    wire([u2["TX1 (18)"], (705, u2["TX1 (18)"][1]), (705, 450), (864, 450), (864, u3["HV2"][1]), u3["HV2"]], SIG)
    g.text(990, u3["HV1"][1] - 6, "→ RX1", size=10.5, fill=SIG)
    g.text(990, u3["HV2"][1] - 6, "TX1 →", size=10.5, fill=SIG)
    g.text(1060, 430, "5 V TX1 을 레이더 RX 에 직접 연결 금지 (레이더 손상)", size=11, weight=700, fill=PWR)

    # ---------------- ④ RS485 ----------------
    g.rect(880, 600, 890, 330, fill="none", stroke=BUS, sw=1.2, rx=8, dash="6 4")
    g.text(894, 622, "④ RS485 (Modbus RTU 슬레이브, 주소 7·8·9, 9600 8N1)", size=14, weight=700, fill=BUS)
    u4 = chip(1060, 690, 180, 190, "U4", "MAX485 5 V 자동 방향", left=["VCC", "GND", "RXD (RO)", "TXD (DI)"],
              right=["A", "B"], fill="#e8eaf6", pitch=44)
    flag(u4["VCC"][0] - 20, u4["VCC"][1], "+5V")
    wire([u4["VCC"], (u4["VCC"][0] - 20, u4["VCC"][1])], PWR)
    wire([u4["GND"], (u4["GND"][0] - 20, u4["GND"][1]), (u4["GND"][0] - 20, u4["GND"][1] + 8)], GNDC)
    gnd(u4["GND"][0] - 20, u4["GND"][1] + 8)
    wire([u2["TX2 (16)"], (790, u2["TX2 (16)"][1]), (790, u4["TXD (DI)"][1]), u4["TXD (DI)"]], SIG)
    wire([u2["RX2 (17)"], (770, u2["RX2 (17)"][1]), (770, u4["RXD (RO)"][1]), u4["RXD (RO)"]], SIG)
    g.text(900, u4["TXD (DI)"][1] - 6, "TX2 →", size=10.5, fill=SIG)
    g.text(900, u4["RXD (RO)"][1] - 6, "← RX2", size=10.5, fill=SIG)
    ya, yb = u4["A"][1], u4["B"][1]
    xa = 1340
    wire([u4["A"], (1600, ya)], BUS)
    wire([u4["B"], (1600, yb)], BUS)
    dot(xa, ya, BUS); dot(xa, yb, BUS)
    # TVS2 (SM712) 와 R1+JP1
    for x in (xa,):
        g.rect(x - 24, yb + 30, 48, 40, fill="#fff", stroke=BUS, sw=1.6, rx=3)
        g.text(x, yb + 55, "SM712", size=10, anchor="middle")
        wire([(x, ya), (x - 10, ya), (x - 10, yb + 30)], BUS)
        wire([(x, yb), (x + 10, yb), (x + 10, yb + 30)], BUS)
        wire([(x, yb + 70), (x, yb + 84)], GNDC)
        gnd(x, yb + 84)
        g.text(x - 30, yb + 52, "TVS2", size=12, weight=700, anchor="end")
    xr = 1470
    dot(xr, ya, BUS); dot(xr, yb, BUS)
    two(xr + 14, ya + 6, 22, 24, "", "", vertical=True)
    g.text(xr + 44, ya + 22, "R1 120 Ω", size=11, weight=700)
    wire([(xr, ya), (xr + 25, ya), (xr + 25, ya + 6)], BUS)
    wire([(xr + 25, ya + 30), (xr + 25, yb - 4)], BUS)
    g.circle(xr + 25, yb - 4, 3, fill="#fff", stroke=BUS, sw=1.4)
    g.circle(xr + 25, yb + 6, 3, fill="#fff", stroke=BUS, sw=1.4)
    g.text(xr + 44, yb + 24, "JP1 (끝 노드만 연결)", size=10.5, fill=C["muted"])
    wire([(xr, yb), (xr + 25, yb), (xr + 25, yb + 6)], BUS)
    label(1600, ya, "RS485_A")
    label(1600, yb, "RS485_B")
    g.text(1340, 900, "RS485_A·B 이름표 = J1-3·4 와 연결 → 제어반 버스 (차폐 꼬임선)", size=11, fill=C["muted"])

    # ---------------- 메모·표제 ----------------
    notes = [
        "1. 전원 순서: J1 +24V → F1 → D1(역전압) → TVS1·C1 → U1 → +5V (보드 5V 핀·레이더·U3 HV·U4·U5)",
        "2. 레벨 변환 U3 의 LV 기준은 +3V3 (U5 또는 보드 3V3 핀). 레이더 신호선은 30 cm 이내로 짧게",
        "3. GND 는 한 점으로 모음. RS485 차폐(J1-5)는 노드 쪽 연결 안 함, 제어반 쪽만 접지",
        "4. R1(120 Ω)은 버스 맨 끝 노드만 JP1 연결. U4 모듈에 종단 저항이 달려 있으면 제거 또는 해제",
        "5. 방향 핀(DE·RE)이 있는 MAX485 모듈이면 Mega 의 빈 핀에 연결하고 펌웨어 DE_PIN 에 번호 지정",
    ]
    for i, n in enumerate(notes):
        g.text(40, 968 + i * 22, n, size=12)
    tx, ty = 1380, 955
    g.rect(tx, ty, 390, 200, fill="#fff", stroke=C["wall"], sw=1.6)
    rows = [("도면", "⑦ 사람 감지 노드 회로도"), ("대상", "500평 NFT 온실 · P1/P2/P3"),
            ("MCU", "ATmega2560 16 MHz"), ("펌웨어", "firmware/rd03d_node v1.0.0"),
            ("부품표", "RD-03D_node_partlist.xlsx"), ("비고", "시범용 — 실물 시험 후 확정")]
    for i, (k, v) in enumerate(rows):
        y = ty + 30 + i * 30
        g.text(tx + 14, y, k, size=12, weight=700)
        g.text(tx + 100, y, v, size=12)
        if i:
            g.line(tx, y - 20, tx + 390, y - 20, stroke="#cfd8dc", sw=1)
    return g.save("7_node_schematic.svg")


if __name__ == "__main__":
    print(main())
