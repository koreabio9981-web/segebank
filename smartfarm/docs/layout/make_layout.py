"""온실 설비 레이아웃 도면 생성 (SVG 3장).

    python docs/layout/make_layout.py
      → docs/layout/1_plan.svg      평면 배치도
      → docs/layout/2_nutrient.svg  양액 배관 흐름도
      → docs/layout/3_control.svg   제어반·통신 결선도

기준: 설정 화면에 등록한 작업장 예시(50m × 8m, NFT 거터 20개 × 12m, 양액 탱크 1,000L).
치수를 바꾸려면 아래 GH 값을 고치고 다시 실행한다. 릴레이·주소 번호는 config/config.yaml 과 같다.
"""
from __future__ import annotations

from pathlib import Path

OUT = Path(__file__).parent
FONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR','WenQuanYi Zen Hei',sans-serif"

C = {  # 색
    "wall": "#37474f", "text": "#263238", "muted": "#607d8b", "grid": "#eceff1",
    "bed": "#e8f5e9", "bed_line": "#43a047", "aisle": "#fafafa", "room": "#fff8e1",
    "supply": "#1e88e5", "return": "#00897b", "fog": "#8e24aa", "air": "#546e7a",
    "heat": "#e53935", "cool": "#00acc1", "sensor": "#fb8c00", "ctrl": "#3949ab",
    "power": "#c62828", "rs485": "#3949ab", "relay": "#6d4c41",
}


class Svg:
    def __init__(self, w: int, h: int, title: str, subtitle: str):
        self.w, self.h = w, h
        self.items: list[str] = []
        self.rect(0, 0, w, h, fill="#ffffff")
        self.text(32, 44, title, size=24, weight=700)
        self.text(32, 70, subtitle, size=14, fill=C["muted"])

    def add(self, s: str) -> None:
        self.items.append(s)

    def rect(self, x, y, w, h, fill="none", stroke="none", sw=1, rx=0, dash=None, opacity=1):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}" '
                 f'stroke="{stroke}" stroke-width="{sw}" opacity="{opacity}"{d}/>')

    def line(self, x1, y1, x2, y2, stroke="#000", sw=1, dash=None, arrow=None):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        a = f' marker-end="url(#{arrow})"' if arrow else ""
        self.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{stroke}" '
                 f'stroke-width="{sw}"{d}{a}/>')

    def path(self, d, stroke="#000", sw=1, fill="none", dash=None, arrow=None):
        da = f' stroke-dasharray="{dash}"' if dash else ""
        a = f' marker-end="url(#{arrow})"' if arrow else ""
        self.add(f'<path d="{d}" stroke="{stroke}" stroke-width="{sw}" fill="{fill}" '
                 f'stroke-linejoin="round"{da}{a}/>')

    def circle(self, cx, cy, r, fill="none", stroke="none", sw=1):
        self.add(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

    def text(self, x, y, s, size=13, fill=None, weight=400, anchor="start", rotate=None):
        r = f' transform="rotate({rotate} {x:.1f} {y:.1f})"' if rotate else ""
        s = str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" font-weight="{weight}" '
                 f'fill="{fill or C["text"]}" text-anchor="{anchor}"{r}>{s}</text>')

    def tag(self, x, y, n, color=C["text"]):
        """번호 표시 (범례와 연결)."""
        self.circle(x, y, 10, fill="#fff", stroke=color, sw=1.8)
        self.text(x, y + 4.5, n, size=12, weight=700, fill=color, anchor="middle")

    def box(self, x, y, w, h, label, sub="", stroke=C["wall"], fill="#fff", size=13):
        self.rect(x, y, w, h, fill=fill, stroke=stroke, sw=1.6, rx=6)
        dy = -6 if sub else 0
        self.text(x + w / 2, y + h / 2 + 5 + dy, label, size=size, weight=600, anchor="middle")
        if sub:
            self.text(x + w / 2, y + h / 2 + 5 + 13, sub, size=11, fill=C["muted"], anchor="middle")

    def save(self, name: str) -> Path:
        defs = "".join(
            f'<marker id="{k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" '
            f'markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{v}"/></marker>'
            for k, v in {"a": C["text"], "sup": C["supply"], "ret": C["return"], "fog": C["fog"],
                         "pwr": C["power"], "rs": C["rs485"], "rel": C["relay"], "air": C["air"]}.items())
        body = "\n".join(self.items)
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" '
               f'viewBox="0 0 {self.w} {self.h}" font-family="{FONT}"><defs>{defs}</defs>\n{body}\n</svg>\n')
        p = OUT / name
        p.write_text(svg, encoding="utf-8")
        return p


# =============================================================================
# 1. 평면 배치도
# =============================================================================
GH = {"L": 50.0, "W": 8.0}
S = 30.0                 # 1 m = 30 px
X0, Y0 = 130.0, 210.0    # 온실 왼쪽 위 모서리


def P(x: float, y: float) -> tuple[float, float]:
    return X0 + x * S, Y0 + y * S


def plan() -> Path:
    L, W = GH["L"], GH["W"]
    g = Svg(1800, 1120, "① 평면 배치도 — NFT 상추 온실 50 m × 8 m (400 ㎡)",
            "거터 20개(베드 4대 × 5줄, 길이 12 m) · 양액 탱크 1,000 L · 동그라미 번호는 아래 범례 · 치수 단위 mm")

    def diamond(cx, cy, label):
        g.path(f"M{cx},{cy - 12} L{cx + 12},{cy} L{cx},{cy + 12} L{cx - 12},{cy} Z", fill="#fff3e0",
               stroke=C["sensor"], sw=2)
        g.text(cx, cy + 4, label, size=10, weight=700, fill=C["sensor"], anchor="middle")

    # ---- 바닥·구획 -------------------------------------------------------
    g.rect(*P(0, 0), L * S, W * S, fill=C["aisle"], stroke=C["wall"], sw=3)
    g.rect(*P(0, 0), 6 * S, 5 * S, fill=C["room"], stroke=C["wall"], sw=2)
    g.rect(*P(0, 5), 6 * S, 3 * S, fill="#f3f3f3", stroke=C["wall"], sw=2)
    g.text(*P(3.0, -0.3), "양액·기계실", size=12, weight=700, anchor="middle")
    g.text(*P(3, 5.75), "전실·작업 통로", size=12, weight=600, anchor="middle")
    for (xa, ya, xb, yb) in [(6, 5.7, 6, 6.9), (4.4, 5, 5.6, 5), (0, 6.2, 0, 7.4)]:
        g.line(*P(xa, ya), *P(xb, yb), stroke=C["aisle"], sw=5)
    g.text(*P(0.15, 7.8), "출입문", size=11, fill=C["muted"])
    g.text(*P(6.12, 6.45), "문", size=11, fill=C["muted"])

    # ---- 육묘·확장 구역 --------------------------------------------------
    g.rect(*P(35, 1.0), 14.3 * S, 6.0 * S, fill="none", stroke=C["muted"], sw=1.2, dash="6 5", rx=4)
    g.text(*P(42.15, 2.3), "육묘·확장 구역", size=15, weight=600, fill=C["muted"], anchor="middle")
    g.text(*P(42.15, 2.95), "같은 규격 베드 2대(거터 10개) 추가 가능", size=11, fill=C["muted"], anchor="middle")
    g.tag(*P(35.6, 1.6), 14, C["muted"])

    # ---- NFT 베드 ---------------------------------------------------------
    beds = [(8, 1.0), (22, 1.0), (8, 5.4), (22, 5.4)]
    for i, (bx, by) in enumerate(beds):
        g.rect(*P(bx, by), 12 * S, 1.6 * S, fill=C["bed"], stroke=C["bed_line"], sw=1.5, rx=2)
        for k in range(5):
            gy = by + 0.2 + k * 0.3
            g.line(*P(bx + 0.15, gy), *P(bx + 11.85, gy), stroke=C["bed_line"], sw=2.4)
        lx, ly = P(bx + 3.0, by + 0.8)
        g.rect(lx - 38, ly - 11, 76, 20, fill="#ffffff", stroke=C["bed_line"], sw=1, rx=10)
        g.text(lx, ly + 4, f"NFT 베드 {i + 1}", size=11, weight=700, fill="#1b5e20", anchor="middle")
        # 경사 방향: 베드 바로 안쪽(통로 쪽) 가장자리에 화살표
        ay = by + 1.85 if by < 4 else by - 0.25
        g.line(*P(bx + 9.5, ay), *P(bx + 6.5, ay), stroke="#2e7d32", sw=1.4, arrow="a")
        g.text(*P(bx + 9.7, ay + 0.12), "경사 1~2%", size=10, fill="#2e7d32")
    g.tag(*P(8.75, 1.8), 8, C["bed_line"])

    # ---- 배관 -------------------------------------------------------------
    sup_y, ret_y = 3.45, 4.45
    # 공급: 순환펌프 → 중앙 통로 상부 → 베드 먼 끝 공급 헤더
    g.path("M{},{} L{},{} L{},{} L{},{}".format(*P(4.6, 2.55), *P(6.3, 2.55), *P(6.3, sup_y), *P(34.2, sup_y)),
           stroke=C["supply"], sw=3)
    for hx in (20.2, 34.2):
        g.line(*P(hx, 1.0), *P(hx, 7.0), stroke=C["supply"], sw=3)
    # 회수: 베드 앞쪽 회수 홈통 → 바닥 회수관 → 탱크
    for rx in (7.8, 21.8):
        g.line(*P(rx, 1.0), *P(rx, 7.0), stroke=C["return"], sw=3, dash="7 4")
    g.path("M{},{} L{},{} L{},{}".format(*P(21.8, ret_y), *P(1.0, ret_y), *P(1.0, 2.55)),
           stroke=C["return"], sw=3, dash="7 4", arrow="ret")
    g.tag(*P(20.85, 3.0), 11, C["supply"])

    # ---- 유동팬 (중앙 상부, 공급·회수관 사이) ------------------------------
    for fx in (13, 27, 38, 45):
        cx, cy = P(fx, 4.0)
        g.circle(cx, cy, 9, fill="#fff", stroke=C["air"], sw=1.6)
        g.line(cx - 6, cy, cx + 6, cy, stroke=C["air"], sw=1.4)
        g.line(cx + 12, cy, cx + 32, cy, stroke=C["air"], sw=1.3, arrow="air")
    g.tag(*P(38, 4.95), 3, C["air"])
    g.text(*P(17.2, 4.15), "중앙 작업 통로 2.8 m", size=11, fill=C["muted"], anchor="middle")

    # ---- 포그 라인 (측면 통로 상부) ----------------------------------------
    for fy in (0.45, 7.55):
        g.line(*P(6.6, fy), *P(49.5, fy), stroke=C["fog"], sw=1.6, dash="4 3")
        for k in range(22):
            g.circle(*P(7.5 + k * 2, fy), 2.6, fill=C["fog"])
    g.path("M{},{} L{},{} L{},{}".format(*P(2.8, 3.65), *P(2.8, 4.1), *P(6.6, 4.1)),
           stroke=C["fog"], sw=1.6, dash="4 3")
    g.line(*P(6.6, 0.45), *P(6.6, 7.55), stroke=C["fog"], sw=1.6, dash="4 3")
    g.tag(*P(47.5, 0.45), 5, C["fog"])

    # ---- 환기: 배기팬(끝벽) · 입기 루버(측벽 앞쪽) -----------------------------
    for fy in (2.0, 6.0):
        fx, fyy = P(L, fy)
        g.rect(fx - 9, fyy - 22, 18, 44, fill="#fff", stroke=C["air"], sw=2)
        g.line(fx - 9, fyy - 22, fx + 9, fyy + 22, stroke=C["air"], sw=1.5)
        g.line(fx + 9, fyy - 22, fx - 9, fyy + 22, stroke=C["air"], sw=1.5)
        g.line(fx + 13, fyy, fx + 50, fyy, stroke=C["air"], sw=2, arrow="air")
    g.text(P(L, 0)[0] + 20, P(0, 4.1)[1], "배기", size=12, fill=C["air"], weight=600)
    g.tag(P(L, 0)[0] + 32, P(0, 3.1)[1], 1, C["air"])
    for ly, d in ((0, 1), (W, -1)):
        lx0, lyy = P(8.5, ly)
        g.rect(lx0, lyy - 5, 3 * S, 10, fill="#fff", stroke=C["air"], sw=2)
        g.line(lx0 + 1.5 * S, lyy - d * 44, lx0 + 1.5 * S, lyy - d * 9, stroke=C["air"], sw=2, arrow="air")
    g.tag(P(12.6, 0)[0], P(0, 0)[1] - 30, 2, C["air"])
    g.text(P(13.1, 0)[0], P(0, 0)[1] - 25, "입기 루버", size=11, fill=C["air"])

    # ---- 냉난방기 ----------------------------------------------------------
    for wy, oy in ((0.0, -1.7), (W, W + 1.0)):
        ix, iy = P(20.3, 0.05 if wy == 0 else W - 0.75)
        g.rect(ix, iy, 1.4 * S, 0.7 * S, fill="#fff", stroke=C["heat"], sw=2, rx=3)
        g.text(ix + 0.7 * S, iy + 15, "HP", size=11, weight=700, fill=C["heat"], anchor="middle")
        ox, oyy = P(20.2, oy)
        g.rect(ox, oyy, 1.6 * S, 0.7 * S, fill="#ffebee", stroke=C["heat"], sw=1.4, rx=3)
        g.text(ox + 0.8 * S, oyy + 15, "실외기", size=10, fill=C["heat"], anchor="middle")
        y1 = oyy + 0.7 * S if wy == 0 else oyy
        y2 = iy if wy == 0 else iy + 0.7 * S
        g.line(ox + 0.8 * S, y1, ix + 0.7 * S, y2, stroke=C["heat"], sw=1.3, dash="3 3")
    g.tag(P(22.5, 0)[0], P(0, -1.35)[1], 4, C["heat"])

    # ---- 센서 -------------------------------------------------------------
    diamond(*P(15.5, 1.8), "S1")
    diamond(*P(29.5, 6.2), "S2")
    g.tag(*P(16.4, 1.8), 6, C["sensor"])
    wx, wy = P(30.5, -1.4)
    diamond(wx, wy, "")
    g.text(wx + 18, wy + 4, "외부 기상 (온습도·일사)", size=11, fill=C["sensor"])
    g.tag(wx - 26, wy, 7, C["sensor"])

    # ---- 양액·기계실 내부 ----------------------------------------------------
    tx, ty = P(1.5, 1.5)
    g.circle(tx, ty, 1.0 * S, fill="#e3f2fd", stroke=C["supply"], sw=2)
    g.text(tx, ty - 1, "양액 탱크", size=11, weight=700, anchor="middle")
    g.text(tx, ty + 13, "1,000 L", size=10, fill=C["muted"], anchor="middle")
    g.tag(*P(0.35, 2.65), 9, C["supply"])
    for (cx_, nm) in ((3.55, "A"), (4.5, "B"), (5.45, "산")):
        cx, cy = P(cx_, 0.6)
        g.circle(cx, cy, 0.38 * S, fill="#fff", stroke=C["relay"], sw=1.6)
        g.text(cx, cy + 4, nm, size=11, weight=700, fill=C["relay"], anchor="middle")
    g.rect(*P(3.2, 1.25), 2.6 * S, 0.55 * S, fill="#fff", stroke=C["relay"], sw=1.4, rx=3)
    g.text(*P(4.5, 1.65), "도징펌프 ×4", size=10, anchor="middle")
    g.tag(*P(5.5, 2.25), 10, C["relay"])
    g.rect(*P(3.0, 2.3), 1.6 * S, 0.55 * S, fill="#fff", stroke=C["supply"], sw=1.6, rx=3)
    g.text(*P(3.8, 2.7), "순환P", size=10, anchor="middle")
    g.rect(*P(2.1, 3.05), 1.4 * S, 0.6 * S, fill="#fff", stroke=C["fog"], sw=1.6, rx=3)
    g.text(*P(2.8, 3.47), "포그P", size=10, anchor="middle")
    g.rect(*P(3.75, 3.05), 2.1 * S, 0.6 * S, fill="#fff", stroke=C["cool"], sw=1.6, rx=3)
    g.text(*P(4.8, 3.47), "칠러/히터", size=10, anchor="middle")
    # 원수 인입
    g.line(P(0, 0.3)[0] - 46, P(0, 0.3)[1], *P(0.15, 0.3), stroke=C["supply"], sw=2, arrow="sup")
    g.text(P(0, 0.3)[0] - 6, P(0, 0.3)[1] - 8, "원수 인입", size=11, fill=C["supply"], anchor="end")
    g.tag(P(0, 0.3)[0] - 24, P(0, 0.3)[1] + 22, 12, C["supply"])
    # 제어반
    g.rect(*P(1.4, 7.05), 2.8 * S, 0.7 * S, fill="#e8eaf6", stroke=C["ctrl"], sw=2, rx=3)
    g.text(*P(2.8, 7.55), "제어반", size=11, weight=700, fill=C["ctrl"], anchor="middle")
    g.tag(*P(4.65, 7.4), 13, C["ctrl"])

    # ---- 치수선 -----------------------------------------------------------
    def dim_h(x1, x2, y, label):
        a, b = P(x1, y), P(x2, y)
        g.line(a[0], a[1], b[0], b[1], stroke=C["muted"], sw=1)
        for xx in (a[0], b[0]):
            g.line(xx, a[1] - 5, xx, a[1] + 5, stroke=C["muted"], sw=1)
        g.text((a[0] + b[0]) / 2, a[1] - 6, label, size=11, fill=C["muted"], anchor="middle")

    dim_h(0, L, -2.7, "50,000")
    for a_, b_ in ((0, 6), (6, 8), (8, 20), (20, 22), (22, 34), (34, 50)):
        dim_h(a_, b_, W + 2.4, f"{(b_ - a_) * 1000:,.0f}")
    a, b = P(-2.9, 0), P(-2.9, W)
    g.line(*a, *b, stroke=C["muted"], sw=1)
    for yy in (a[1], b[1]):
        g.line(a[0] - 5, yy, a[0] + 5, yy, stroke=C["muted"], sw=1)
    g.text(a[0] - 8, (a[1] + b[1]) / 2 + 4, "8,000", size=11, fill=C["muted"], anchor="end")
    rx_ = P(L, 0)[0] + 92
    g.text(rx_, P(0, -0.35)[1], "폭 구성", size=10, fill=C["muted"], weight=600)
    for a_, b_, nm in ((0, 1.0, "통로"), (1.0, 2.6, "베드"), (2.6, 5.4, "중앙 통로"), (5.4, 7.0, "베드"), (7.0, 8.0, "통로")):
        g.text(rx_, P(0, (a_ + b_) / 2)[1] + 4, f"{(b_ - a_) * 1000:,.0f} {nm}", size=10, fill=C["muted"])

    # 방위·축척
    nx, ny = 1720, 62
    g.path(f"M{nx},{ny - 22} L{nx + 9},{ny + 6} L{nx},{ny} L{nx - 9},{ny + 6} Z", fill=C["text"])
    g.text(nx, ny + 22, "N (예시)", size=11, anchor="middle")
    g.line(1490, 72, 1490 + 5 * S, 72, stroke=C["text"], sw=3)
    g.text(1490 + 2.5 * S, 64, "5 m", size=11, anchor="middle")

    # ---- 범례 -------------------------------------------------------------
    rows = [
        (1, "배기 환기팬", "2대 · Ø1,000급", "릴레이 10-0 → 전자접촉기"),
        (2, "입기 루버", "2곳 · 측벽 앞쪽", "팬 연동 (중력식 자동 개폐)"),
        (3, "유동팬", "4대 · 중앙 상부", "상시 운전 (수동 스위치)"),
        (4, "냉난방기 (히트펌프)", "실내기 2 + 실외기 2", "10-1 냉방 / 10-2 난방 (외부 접점)"),
        (5, "포그 노즐 라인", "2줄 · 노즐 2 m 간격", "포그 펌프 10-3 (10초 분무 / 50초 휴지)"),
        (6, "온습도 센서 (통풍형)", "S1 주센서 · S2 비교", "RS485 주소 1 (S2 = 주소 4 예비)"),
        (7, "외부 기상 센서", "온습도 · 일사", "모니터링 (예비 입력)"),
        (8, "NFT 베드", "4대 × 거터 5 = 20개", "길이 12 m · 주간 20 cm · 1,200주"),
        (9, "양액 탱크", "1,000 L · 플로트 3개", "EC·pH·수온 주소 2 · 플로트 주소 3"),
        (10, "A·B 원액 · 산 탱크", "200 L × 2 + 산 50 L", "도징 10-4 A · 10-5 B · 10-6 산 · 10-7 알칼리"),
        (11, "순환펌프 · 공급 헤더", "필터 + 유량계", "릴레이 11-0 · 유량계 주소 3 (30 L/min)"),
        (12, "원수 보충 밸브", "전자밸브", "릴레이 11-1 (저수위 → 만수위)"),
        (13, "제어반", "PC · RS485 · 릴레이 · UPS", "③ 결선도 참고"),
        (14, "육묘·확장 구역", "14.3 m × 6 m", "베드 2대 추가 가능"),
    ]
    ly = 640
    g.text(32, ly - 16, "범례 (동그라미 번호 = 도면 표시)", size=16, weight=700)
    for i, (n, name, qty, ctl) in enumerate(rows):
        cx = 32 if i < 7 else 892
        ry_ = ly + (i % 7) * 40
        g.rect(cx, ry_, 836, 34, fill="#fafafa" if i % 2 == 0 else "#fff", stroke=C["grid"])
        g.tag(cx + 20, ry_ + 17, n)
        g.text(cx + 40, ry_ + 22, name, size=13, weight=600)
        g.text(cx + 240, ry_ + 22, qty, size=12, fill=C["muted"])
        g.text(cx + 450, ry_ + 22, ctl, size=12)

    yy = 945
    for i, (col, dash, nm) in enumerate(((C["supply"], None, "양액 공급관 (상부)"), (C["return"], "7 4", "회수관 (바닥, 자연 낙하)"),
                                          (C["fog"], "4 3", "포그 배관"), (C["heat"], "3 3", "냉매 배관"))):
        x_ = 32 + i * 260
        g.line(x_, yy, x_ + 40, yy, stroke=col, sw=3, dash=dash)
        g.text(x_ + 50, yy + 4, nm, size=12)
    notes = [
        "· 센서 S1 은 작물 생장점 높이(베드 위), 통풍형 차광통 안. 히트펌프 바람·포그가 직접 닿지 않는 위치",
        "· 거터는 양액실 쪽으로 1~2% 낮게 → 회수 홈통 → 바닥 회수관으로 자연 낙하. 탱크는 회수관보다 낮게 (필요하면 집수정 + 이송펌프)",
        "· 배기팬 반대쪽(측벽 앞부분)에 입기 루버를 두어 길이 방향으로 공기가 흐르게 함. 환기 용량은 체적 1,600 ㎥ 기준 시간당 40~60회로 확인",
        "· 실제 치수·장비 용량은 현장 실측과 설비 업체 설계로 확정하세요. 이 도면은 제어 시스템 배치 검토용 예시입니다.",
    ]
    for i, t in enumerate(notes):
        g.text(32, 985 + i * 24, t, size=12, fill=C["muted"])
    return g.save("1_plan.svg")


# =============================================================================
# 2. 양액 배관 흐름도
# =============================================================================
def nutrient() -> Path:
    g = Svg(1600, 860, "② 양액 배관 흐름도 — NFT 순환식",
            "괄호 안 = 제어 신호 (릴레이 주소-채널 / RS485 주소) · config/config.yaml 의 modbus 설정과 같음")

    def pipe(points, col=C["supply"], dash=None, arrow="sup", sw=3):
        d = "M" + " L".join(f"{x},{y}" for x, y in points)
        g.path(d, stroke=col, sw=sw, dash=dash, arrow=arrow)

    # 원수 계통
    g.box(40, 150, 150, 60, "원수", "지하수·상수")
    g.box(250, 150, 130, 60, "필터", "100 mesh")
    g.box(440, 140, 170, 80, "원수 보충 밸브", "(릴레이 11-1)", stroke=C["supply"])
    pipe([(190, 180), (250, 180)])
    pipe([(380, 180), (440, 180)])
    # 포그 분기
    g.box(440, 260, 170, 70, "포그 고압 펌프", "(릴레이 10-3)", stroke=C["fog"])
    g.box(680, 260, 210, 70, "포그 노즐 2줄", "온실 상부 · 노즐 44개", stroke=C["fog"])
    pipe([(315, 210), (315, 295), (440, 295)], col=C["fog"], arrow="fog")
    pipe([(610, 295), (680, 295)], col=C["fog"], arrow="fog")

    # 양액 탱크
    tx, ty, tw, th = 700, 420, 260, 250
    g.rect(tx, ty, tw, th, fill="#e3f2fd", stroke=C["supply"], sw=2.5, rx=10)
    g.text(tx + tw / 2, ty + 30, "양액 탱크 1,000 L", size=16, weight=700, anchor="middle")
    # 수위 플로트
    for i, (nm, lv) in enumerate((("만수위 H (95%)", 0.18), ("보충 L (60%)", 0.48), ("최저 LL (15%)", 0.85))):
        yy = ty + th * lv
        g.line(tx, yy, tx + 70, yy, stroke=C["muted"], sw=1, dash="3 3")
        g.circle(tx + 82, yy, 6, fill="#fff", stroke=C["sensor"], sw=1.8)
        g.text(tx + 94, yy + 4, nm, size=11, fill=C["text"])
    g.text(tx + 10, ty + th - 14, "플로트 3개 → RS485 주소 3", size=11, fill=C["sensor"])
    # 센서
    g.box(tx + 178, ty + 92, 74, 60, "EC·pH·수온", "주소 2", stroke=C["sensor"], size=11)
    pipe([(610, 180), (925, 180), (925, ty)])
    g.text(935, 300, "보충수", size=11, fill=C["supply"])

    # 원액 도징
    for i, (nm, ch, col) in enumerate((("A 원액", "10-4", C["relay"]), ("B 원액", "10-5", C["relay"]),
                                      ("산 (pH↓)", "10-6", C["fog"]), ("알칼리 (pH↑)", "10-7", C["muted"]))):
        y = 380 + i * 90
        g.box(60, y, 140, 60, nm, "200 L" if i < 2 else "50 L", stroke=col)
        g.box(270, y + 5, 170, 50, "도징 펌프", f"(릴레이 {ch})", stroke=col, size=12)
        pipe([(200, y + 30), (270, y + 30)], col=col, arrow="rel", sw=2)
        pipe([(440, y + 30), (560, y + 30), (560, ty + 120), (tx, ty + 120)] if i == 0 else
             [(440, y + 30), (560, y + 30)], col=col, arrow=None if i else "rel", sw=2)
    g.line(560, 410, 560, 680, stroke=C["relay"], sw=2)
    g.text(470, 720, "A·B 는 따로 투입 (침전 방지)", size=11, fill=C["muted"])
    g.text(470, 738, "투입 후 5분 교반 대기 → 재측정", size=11, fill=C["muted"])

    # 칠러/히터 순환
    g.box(tx + 20, ty + th + 50, 220, 60, "칠러 / 수온 히터", "(릴레이 11-2 / 11-3)", stroke=C["cool"])
    pipe([(tx + 60, ty + th), (tx + 60, ty + th + 50)], col=C["cool"], arrow=None, sw=2)
    pipe([(tx + 200, ty + th + 50), (tx + 200, ty + th)], col=C["cool"], arrow="sup", sw=2)

    # 순환 계통
    g.box(1040, 470, 160, 70, "순환 펌프", "(릴레이 11-0)", stroke=C["supply"])
    g.box(1260, 470, 130, 70, "필터", "디스크 120 mesh")
    g.box(1260, 340, 130, 70, "유량계", "주소 3 · 기준 21 L/min", stroke=C["sensor"], size=12)
    g.box(1240, 180, 300, 90, "공급 헤더 → NFT 거터 20개", "거터당 1.5 L/min · 합계 30 L/min")
    g.box(1240, 640, 300, 80, "회수 홈통 → 회수관", "경사 1~2% 자연 낙하", stroke=C["return"])
    pipe([(tx + tw, 505), (1040, 505)])
    pipe([(1200, 505), (1260, 505)])
    pipe([(1325, 470), (1325, 410)])
    pipe([(1325, 340), (1325, 270)])
    pipe([(1500, 270), (1500, 640)], col=C["return"], dash="7 4", arrow="ret")
    g.text(1510, 460, "베드 통과", size=12, fill=C["return"], rotate=90)
    pipe([(1240, 680), (tx + tw - 40, 680), (tx + tw - 40, ty + th)], col=C["return"], dash="7 4", arrow="ret")
    g.text(1080, 700, "회수 양액", size=12, fill=C["return"])

    # 안전 하드와이어
    g.rect(1040, 760, 520, 70, fill="#ffebee", stroke=C["power"], sw=1.5, rx=8)
    g.text(1060, 788, "별도 안전 회로 (제어 PC 고장 대비)", size=13, weight=700, fill=C["power"])
    g.text(1060, 810, "유량 스위치 → 경광등·부저 직결 / 최저 수위 플로트 → 순환펌프 전원 차단", size=12)

    g.text(40, 800, "※ 파란 실선 = 양액·원수, 청록 점선 = 회수, 보라 = 포그·산, 갈색 = 원액", size=12, fill=C["muted"])
    return g.save("2_nutrient.svg")


# =============================================================================
# 3. 제어반·통신 결선도
# =============================================================================
def control() -> Path:
    g = Svg(1600, 1000, "③ 제어반·통신 결선도",
            "RS485(Modbus RTU, 9600 bps) 한 줄에 장치를 주소로 구분 · 릴레이 → 전자접촉기(MC) → 장비 · 번호는 config.yaml 과 같음")

    # 전원
    g.box(40, 120, 180, 60, "주 차단기", "AC 220 V / 380 V", stroke=C["power"])
    g.box(40, 230, 180, 60, "UPS", "제어부 전용 30분 이상", stroke=C["power"])
    g.box(40, 340, 180, 60, "SMPS DC 24 V", "센서·릴레이 전원", stroke=C["power"])
    g.line(130, 180, 130, 230, stroke=C["power"], sw=2.5, arrow="pwr")
    g.line(130, 290, 130, 340, stroke=C["power"], sw=2.5, arrow="pwr")

    # 제어 PC
    g.rect(300, 110, 330, 200, fill="#e8eaf6", stroke=C["ctrl"], sw=2.5, rx=10)
    g.text(465, 140, "제어 PC (산업용 PC 또는 라즈베리파이)", size=13, weight=700, fill=C["ctrl"], anchor="middle")
    for i, t in enumerate(("controller — 수집·습공기 계산·제어", "settings — 설정 화면 :8000",
                           "InfluxDB :8086 — 데이터 저장", "Grafana :3000 — 대시보드·알람")):
        g.rect(320, 156 + i * 36, 290, 28, fill="#fff", stroke=C["ctrl"], sw=1, rx=4)
        g.text(332, 175 + i * 36, t, size=12)
    g.line(220, 260, 300, 260, stroke=C["power"], sw=2, arrow="pwr")
    # 네트워크
    g.box(720, 130, 200, 60, "공유기 / VPN", "외부 접속은 VPN 으로만", stroke=C["ctrl"])
    g.box(1000, 130, 220, 60, "관리자 PC·휴대폰", "Grafana·설정 화면 접속", stroke=C["ctrl"])
    g.line(630, 160, 720, 160, stroke=C["ctrl"], sw=2, arrow="rs")
    g.line(920, 160, 1000, 160, stroke=C["ctrl"], sw=2, arrow="rs")
    g.text(675, 152, "LAN", size=11, fill=C["ctrl"], anchor="middle")
    g.box(720, 230, 200, 60, "USB-RS485 변환기", "/dev/ttyUSB0", stroke=C["rs485"])
    g.line(630, 260, 720, 260, stroke=C["rs485"], sw=2, arrow="rs")

    # RS485 버스
    by = 400
    g.line(820, 290, 820, by, stroke=C["rs485"], sw=3)
    g.line(300, by, 1560, by, stroke=C["rs485"], sw=4)
    g.text(1560, by - 10, "RS485 버스 (A/B 2선 + GND, 실드선, 양 끝 120Ω 종단저항)", size=12, fill=C["rs485"],
           anchor="end", weight=600)
    devices = [
        (300, "주소 1", "온습도 센서 S1", "온도 x0.1 · 습도 x0.1"),
        (510, "주소 2", "EC·pH·수온 변환기", "EC x0.01 · pH x0.01"),
        (720, "주소 3", "입력 모듈", "플로트 3 · 유량계"),
        (930, "주소 4 (예비)", "온습도 센서 S2", "비교·백업"),
        (1140, "주소 10", "릴레이 8채널", "환경·도징"),
        (1350, "주소 11", "릴레이 4채널", "NFT 양액"),
    ]
    for x, addr, nm, sub in devices:
        col = C["relay"] if "릴레이" in nm else C["sensor"]
        g.line(x + 90, by, x + 90, by + 50, stroke=C["rs485"], sw=2)
        g.rect(x, by + 50, 180, 80, fill="#fff", stroke=col, sw=2, rx=6)
        g.text(x + 90, by + 72, addr, size=12, weight=700, fill=C["rs485"], anchor="middle")
        g.text(x + 90, by + 95, nm, size=13, weight=600, anchor="middle")
        g.text(x + 90, by + 115, sub, size=11, fill=C["muted"], anchor="middle")

    # 릴레이 채널 → 장비
    ch10 = [("10-0", "배기 환기팬 2대", "MC → 팬 모터"), ("10-1", "냉난방기 냉방", "히트펌프 외부 접점"),
            ("10-2", "냉난방기 난방", "히트펌프 외부 접점"), ("10-3", "포그 펌프", "MC → 고압 펌프"),
            ("10-4", "A 원액 펌프", "도징 펌프"), ("10-5", "B 원액 펌프", "도징 펌프"),
            ("10-6", "산 펌프", "도징 펌프"), ("10-7", "알칼리 펌프", "도징 펌프")]
    ch11 = [("11-0", "순환 펌프", "MC → 펌프 (최저수위 차단 직렬)"), ("11-1", "원수 보충 밸브", "전자밸브 AC 220 V"),
            ("11-2", "양액 칠러", "MC / 운전 접점"), ("11-3", "수온 히터", "MC → 히터")]
    y0 = 590
    g.line(1230, by + 130, 1230, y0 - 10, stroke=C["relay"], sw=2)
    g.line(1440, by + 130, 1440, y0 - 10, stroke=C["relay"], sw=2)
    g.line(300, y0 - 10, 1230, y0 - 10, stroke=C["relay"], sw=2)
    g.text(300, y0 - 18, "주소 10 릴레이 출력", size=12, fill=C["relay"], weight=600)
    for i, (ch, nm, sub) in enumerate(ch10):
        x = 300 + (i % 4) * 230
        y = y0 + (i // 4) * 95
        g.line(x + 100, y0 - 10, x + 100, y, stroke=C["relay"], sw=1.2, arrow="rel") if i < 4 else None
        g.rect(x, y, 210, 70, fill="#fff", stroke=C["relay"], sw=1.6, rx=6)
        g.text(x + 12, y + 24, ch, size=13, weight=700, fill=C["relay"])
        g.text(x + 62, y + 24, nm, size=13, weight=600)
        g.text(x + 12, y + 50, sub, size=11, fill=C["muted"])
    g.text(1270, y0 - 18, "주소 11 릴레이 출력", size=12, fill=C["relay"], weight=600)
    g.line(1270, y0 - 10, 1560, y0 - 10, stroke=C["relay"], sw=2)
    for i, (ch, nm, sub) in enumerate(ch11):
        y = y0 + i * 58
        g.rect(1270, y, 290, 52, fill="#fff", stroke=C["relay"], sw=1.6, rx=6)
        g.text(1282, y + 22, ch, size=13, weight=700, fill=C["relay"])
        g.text(1332, y + 22, nm, size=13, weight=600)
        g.text(1282, y + 43, sub, size=11, fill=C["muted"])

    # 안전·운전 원칙
    g.rect(40, 850, 1520, 120, fill="#fff8e1", stroke="#f9a825", sw=1.5, rx=8)
    g.text(60, 878, "제어반 구성 원칙", size=14, weight=700)
    tips = [
        "1. 장비마다 수동/자동 전환 스위치 — 수동이면 제어 PC 와 무관하게 운전 (PC 고장 시 현장 운전 보장)",
        "2. 릴레이는 신호만, 모터·히터 전원은 전자접촉기(MC)+열동계전기로 — 냉방·난방 접점은 히트펌프 자체 인터록과 함께 사용",
        "3. 순환펌프는 최저 수위 플로트를 MC 코일에 직렬로 연결(공회전 하드 보호), 유량 스위치 → 경광등 직결",
        "4. RS485 는 데이지체인(한 줄 연결), 별 모양 분기 금지 · 동력선과 30 cm 이상 이격 · 실드는 한쪽만 접지",
    ]
    for i, t in enumerate(tips):
        g.text(60, 902 + i * 18, t, size=12)
    return g.save("3_control.svg")


if __name__ == "__main__":
    for f in (plan, nutrient, control):
        print(f())
