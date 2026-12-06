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
GH = {"L": 52.0, "W": 32.0, "spans": 4}   # 500평: 4연동 (동 폭 8 m) × 길이 52 m
S = 22.0                 # 1 m = 22 px
X0, Y0 = 190.0, 200.0    # 온실 왼쪽 위 모서리
SPAN = 8.0
BED_X = [(7.5, 19.5), (20.5, 32.5), (33.5, 45.5)]   # 베드 줄 (길이 12 m)
BED_Y = [(1.0, 2.6), (5.4, 7.0)]                    # 한 동 안 베드 2대


def P(x: float, y: float) -> tuple[float, float]:
    return X0 + x * S, Y0 + y * S


def plan() -> Path:
    L, W, N = GH["L"], GH["W"], GH["spans"]
    g = Svg(1800, 1290, "① 평면 배치도 — 500평 4연동 비닐온실 52 m × 32 m (1,664 ㎡)",
            "동 폭 8 m × 4연동 · NFT 베드 24대(거터 120개, 길이 12 m) · 천창·측창 자동 개폐 · 양액 3,000 L · 번호는 오른쪽 범례 · 치수 mm")

    def diamond(cx, cy, label):
        g.path(f"M{cx},{cy - 11} L{cx + 11},{cy} L{cx},{cy + 11} L{cx - 11},{cy} Z", fill="#fff3e0",
               stroke=C["sensor"], sw=2)
        g.text(cx, cy + 4, label, size=9, weight=700, fill=C["sensor"], anchor="middle")

    # ---- 바닥·구획 -------------------------------------------------------
    g.rect(*P(0, 0), L * S, W * S, fill=C["aisle"], stroke=C["wall"], sw=3)
    for k in range(1, N):   # 연동 골(기둥·물받이) 선
        g.line(*P(0, k * SPAN), *P(L, k * SPAN), stroke="#90a4ae", sw=1.2, dash="10 6")
    for k in range(N):
        g.text(P(L, 0)[0] - 6, P(0, k * SPAN + 0.75)[1], f"{k + 1}동", size=11, weight=700,
               fill=C["muted"], anchor="end")
    g.rect(*P(0, 0), 6 * S, 10 * S, fill=C["room"], stroke=C["wall"], sw=2)
    g.rect(*P(0, 10), 6 * S, 22 * S, fill="#f3f3f3", stroke=C["wall"], sw=2)
    g.text(*P(4.3, 9.5), "양액·기계실", size=11, weight=700, anchor="middle")
    g.text(*P(3, 15.5), "전실·작업장", size=12, weight=600, anchor="middle")
    g.text(*P(3, 16.4), "(포장·수확물 보관)", size=10, fill=C["muted"], anchor="middle")
    for (xa, ya, xb, yb) in [(0, 20, 0, 22.5), (4.2, 10, 5.6, 10), (6, 25, 6, 27), (6, 4.2, 6, 5.6)]:
        g.line(*P(xa, ya), *P(xb, yb), stroke=C["aisle"], sw=5)
    g.text(P(0, 21.2)[0] - 6, P(0, 21.2)[1] + 4, "출입문", size=11, fill=C["muted"], anchor="end")
    g.text(*P(6.2, 26.6), "문", size=10, fill=C["muted"])

    # ---- 육묘·확장 구역 --------------------------------------------------
    g.rect(*P(46.5, 1.0), 5.0 * S, 30.0 * S, fill="none", stroke=C["muted"], sw=1.2, dash="6 5", rx=4)
    g.text(*P(49, 15.6), "육묘·확장 구역", size=13, weight=600, fill=C["muted"], anchor="middle", rotate=-90)
    g.tag(*P(49, 2.0), 15, C["muted"])
    # 육묘 관수 밸브 2구역 (자동 가압펌프 → 구역 전자밸브 → 점적·저면관수)
    for i, yv in enumerate((8.0, 22.0)):
        vx, vy = P(47.4, yv)
        g.rect(vx - 9, vy - 9, 18, 18, fill="#e0f2f1", stroke="#00897b", sw=2, rx=2)
        g.text(vx, vy + 4, f"V{i + 1}", size=9, weight=700, fill="#00897b", anchor="middle")
        g.line(vx + 9, vy, vx + 4.0 * S, vy, stroke="#00897b", sw=2, dash="2 3")
    g.tag(*P(47.4, 6.6), 18, "#00897b")

    # ---- 천창 (동마다 용마루) -----------------------------------------------
    for k in range(N):
        y = k * SPAN + 3.75
        g.rect(*P(7.0, y), 43.0 * S, 0.5 * S, fill="#fff8c4", stroke="#c9a400", sw=1.2, opacity=0.9)
    g.tag(*P(50.6, 3 * SPAN + 4.0), 2, "#a68a00")

    # ---- 측창 (양쪽 긴 벽) --------------------------------------------------
    for y, d in ((0, -1), (W, 1)):
        x0, yy = P(7.0, y)
        g.rect(x0, yy - 4 + d * 5, 39.0 * S, 8, fill="#ffe0b2", stroke="#ef6c00", sw=1.5)
    g.tag(*P(7.0, -0.9), 3, "#ef6c00")
    g.text(*P(7.6, -0.75), "측창 북·남 (권취식, 따로 제어 → 바람 받는 쪽 먼저 닫음)", size=11, fill="#ef6c00")

    # ---- NFT 베드 ---------------------------------------------------------
    n = 0
    for k in range(N):
        for (y0, y1) in BED_Y:
            for (x0, x1) in BED_X:
                n += 1
                yy0 = k * SPAN + y0
                g.rect(*P(x0, yy0), (x1 - x0) * S, (y1 - y0) * S, fill=C["bed"], stroke=C["bed_line"], sw=1.2, rx=2)
                for j in range(5):
                    gy = yy0 + 0.2 + j * 0.3
                    g.line(*P(x0 + 0.15, gy), *P(x1 - 0.15, gy), stroke=C["bed_line"], sw=1.6)
    g.tag(*P(46.0, 3 * SPAN + 6.2), 9, C["bed_line"])

    # ---- 배관: 공급 헤더(먼 끝) · 회수 홈통(가까운 끝) ----------------------------
    sup_y, ret_y = 3.25, 4.75
    g.path("M{},{} L{},{} L{},{} L{},{}".format(*P(4.4, 3.4), *P(5.4, 3.4), *P(5.4, sup_y), *P(45.75, sup_y)),
           stroke=C["supply"], sw=3)
    for (_, x1) in BED_X:
        g.line(*P(x1 + 0.25, 0.8), *P(x1 + 0.25, W - 0.8), stroke=C["supply"], sw=2.4)
    for (x0, _) in BED_X:
        g.line(*P(x0 - 0.25, 0.8), *P(x0 - 0.25, W - 0.8), stroke=C["return"], sw=2.4, dash="7 4")
    g.path("M{},{} L{},{} L{},{}".format(*P(33.25, ret_y), *P(1.0, ret_y), *P(1.0, 4.4)),
           stroke=C["return"], sw=3, dash="7 4", arrow="ret")
    g.tag(*P(32.75, 1.3 + SPAN), 12, C["supply"])

    # ---- 유동팬 (동마다 중앙 통로 4대) ----------------------------------------
    for k in range(N):
        for fx in (11.0, 24.0, 37.0, 44.0):
            cx, cy = P(fx, k * SPAN + 4.0 if k else 4.0 + 0.0)
            if k == 0:
                cy = P(0, 4.0)[1]
            g.circle(cx, cy, 7, fill="#fff", stroke=C["air"], sw=1.5)
            g.line(cx - 5, cy, cx + 5, cy, stroke=C["air"], sw=1.2)
            g.line(cx + 9, cy, cx + 26, cy, stroke=C["air"], sw=1.2, arrow="air")
    g.tag(*P(44.0, SPAN + 5.0), 4, C["air"])

    # ---- 포그 라인 (골 아래 + 양 측벽) ----------------------------------------
    for fy in (0.5, 8.0, 16.0, 24.0, 31.5):
        g.line(*P(7.0, fy), *P(46.0, fy), stroke=C["fog"], sw=1.4, dash="4 3")
        for j in range(20):
            g.circle(*P(7.5 + j * 2, fy), 2.2, fill=C["fog"])
    g.line(*P(5.9, 0.5), *P(5.9, 31.5), stroke=C["fog"], sw=1.4, dash="4 3")
    g.line(*P(4.4, 6.2), *P(5.9, 6.2), stroke=C["fog"], sw=1.4, dash="4 3")
    g.tag(*P(45.0, 2 * SPAN + 0.9), 6, C["fog"])

    # ---- 배기팬 (뒤 끝벽, 동마다 1대) -----------------------------------------
    for k in range(N):
        fx, fyy = P(L, k * SPAN + 4.0)
        g.rect(fx - 8, fyy - 20, 16, 40, fill="#fff", stroke=C["air"], sw=2)
        g.line(fx - 8, fyy - 20, fx + 8, fyy + 20, stroke=C["air"], sw=1.4)
        g.line(fx + 8, fyy - 20, fx - 8, fyy + 20, stroke=C["air"], sw=1.4)
        g.line(fx + 11, fyy, fx + 40, fyy, stroke=C["air"], sw=2, arrow="air")
    g.tag(P(L, 0)[0] + 28, P(0, 6.4)[1], 1, C["air"])

    # ---- 히트펌프 (동마다 실내기 1, 앞쪽 실외기) --------------------------------
    for k in range(N):
        ix, iy = P(6.15, k * SPAN + 6.0) if k else P(6.15, 6.0)
        if k == 0:
            ix, iy = P(6.15, 7.0)
        g.rect(ix, iy, 1.2 * S, 0.9 * S, fill="#fff", stroke=C["heat"], sw=1.8, rx=3)
        g.text(ix + 0.6 * S, iy + 14, "HP", size=9, weight=700, fill=C["heat"], anchor="middle")
    for j, oy in enumerate((11.5, 15.5, 24.0, 28.0)):
        ox, oyy = P(-3.4, oy)
        g.rect(ox, oyy, 2.4 * S, 1.6 * S, fill="#ffebee", stroke=C["heat"], sw=1.3, rx=3)
        g.text(ox + 1.2 * S, oyy + 22, "실외기", size=10, fill=C["heat"], anchor="middle")
    g.line(*P(-1.0, 13.0), *P(6.15, 13.0), stroke=C["heat"], sw=1.2, dash="3 3")
    g.text(*P(-2.2, 10.9), "냉매관", size=10, fill=C["heat"], anchor="middle")
    g.tag(*P(-2.2, 30.5), 5, C["heat"])

    # ---- 센서 -------------------------------------------------------------
    diamond(*P(26.0, SPAN + 4.6), "S1")
    diamond(*P(26.0, 2 * SPAN + 4.6), "S2")
    g.tag(*P(27.2, SPAN + 4.6), 7, C["sensor"])
    diamond(*P(20.0, 2 * SPAN + 4.6), "L1")     # 실내 광센서 (PAR)
    g.tag(*P(21.2, 2 * SPAN + 4.6), 16, C["sensor"])
    cx_, cy_ = P(40.5, 0.55)
    g.text(cx_, cy_ + 4, "차광커튼 (천장 전체, 수평 개폐)", size=10, fill="#8e24aa", anchor="middle")
    g.tag(cx_ - 95, cy_, 17, "#8e24aa")
    wx, wy = P(28.0, -2.6)
    diamond(wx, wy, "W")
    g.text(wx + 16, wy + 4, "외부 기상대 (풍속·풍향·감우·우량·일사·적설·온습도) — 지붕보다 높게, 그늘 없는 곳", size=11, fill=C["sensor"])
    g.tag(wx - 24, wy, 8, C["sensor"])

    # ---- 양액·기계실 내부 ----------------------------------------------------
    tx, ty = P(1.9, 2.6)
    g.circle(tx, ty, 1.5 * S, fill="#e3f2fd", stroke=C["supply"], sw=2)
    g.text(tx, ty - 1, "양액 탱크", size=10, weight=700, anchor="middle")
    g.text(tx, ty + 12, "3,000 L", size=9, fill=C["muted"], anchor="middle")
    g.tag(*P(0.5, 0.6), 10, C["supply"])
    for (cx_, nm) in ((4.0, "A"), (5.2, "B")):
        cx, cy = P(cx_, 1.0)
        g.circle(cx, cy, 0.5 * S, fill="#fff", stroke=C["relay"], sw=1.5)
        g.text(cx, cy + 4, nm, size=10, weight=700, fill=C["relay"], anchor="middle")
    cx, cy = P(4.6, 2.2)
    g.circle(cx, cy, 0.35 * S, fill="#fff", stroke=C["fog"], sw=1.5)
    g.text(cx, cy + 4, "산", size=9, weight=700, fill=C["fog"], anchor="middle")
    g.tag(*P(5.6, 2.2), 11, C["relay"])
    g.rect(*P(3.6, 3.0), 1.6 * S, 0.8 * S, fill="#fff", stroke=C["supply"], sw=1.5, rx=3)
    g.text(*P(4.4, 3.55), "순환P", size=9, anchor="middle")
    g.rect(*P(3.6, 5.8), 1.6 * S, 0.8 * S, fill="#fff", stroke=C["fog"], sw=1.5, rx=3)
    g.text(*P(4.4, 6.35), "포그P", size=9, anchor="middle")
    g.rect(*P(0.5, 5.6), 2.4 * S, 0.8 * S, fill="#fff", stroke=C["cool"], sw=1.5, rx=3)
    g.text(*P(1.7, 6.15), "칠러·히터", size=9, anchor="middle")
    g.tag(*P(4.4, 4.6), 13, C["supply"])
    # 원수 인입
    g.line(P(0, 0.5)[0] - 50, P(0, 0.5)[1], *P(0.2, 0.5), stroke=C["supply"], sw=2, arrow="sup")
    g.text(P(0, 0.5)[0] - 54, P(0, 0.5)[1] + 4, "원수", size=11, fill=C["supply"], anchor="end")
    # 제어반 (자립형)
    g.rect(*P(0.3, 7.4), 2.6 * S, 0.9 * S, fill="#e8eaf6", stroke=C["ctrl"], sw=2, rx=3)
    g.text(*P(1.6, 8.05), "제어반 CP-1", size=10, weight=700, fill=C["ctrl"], anchor="middle")
    g.tag(*P(1.6, 9.1), 14, C["ctrl"])

    # ---- 치수선 -----------------------------------------------------------
    def dim_h(x1, x2, y, label):
        a, b = P(x1, y), P(x2, y)
        g.line(a[0], a[1], b[0], b[1], stroke=C["muted"], sw=1)
        for xx in (a[0], b[0]):
            g.line(xx, a[1] - 5, xx, a[1] + 5, stroke=C["muted"], sw=1)
        g.text((a[0] + b[0]) / 2, a[1] - 5, label, size=10, fill=C["muted"], anchor="middle")

    def dim_v(x, y1, y2, label):
        a, b = P(x, y1), P(x, y2)
        g.line(*a, *b, stroke=C["muted"], sw=1)
        for yy in (a[1], b[1]):
            g.line(a[0] - 5, yy, a[0] + 5, yy, stroke=C["muted"], sw=1)
        g.text(a[0] - 6, (a[1] + b[1]) / 2 + 4, label, size=10, fill=C["muted"], anchor="end")

    dim_h(0, L, -4.2, "52,000")
    segs = [0, 6, 7.5, 19.5, 20.5, 32.5, 33.5, 45.5, 46.5, 52]
    for a_, b_ in zip(segs, segs[1:]):
        dim_h(a_, b_, W + 1.8, f"{(b_ - a_) * 1000:,.0f}")
    dim_v(-5.4, 0, W, "32,000")
    # 방위·축척
    nx, ny = 1330, 70
    g.path(f"M{nx},{ny - 20} L{nx + 8},{ny + 5} L{nx},{ny} L{nx - 8},{ny + 5} Z", fill=C["text"])
    g.text(nx, ny + 20, "N (예시)", size=10, anchor="middle")
    g.line(1160, 76, 1160 + 5 * S, 76, stroke=C["text"], sw=3)
    g.text(1160 + 2.5 * S, 68, "5 m", size=11, anchor="middle")

    # ---- 범례 (오른쪽) -------------------------------------------------------
    rows = [
        (1, "배기팬", "4대 · 뒤 끝벽 · 0.75 kW", "2단계: 창 다 열어도 26℃↑ · 10-0"),
        (2, "천창", "동마다 1줄 · 감속모터 4대", "11-6 열림 / 11-7 닫힘"),
        (3, "측창 북·남", "양 측벽 · 권취 개폐기 2대", "북 12-0/12-1 · 남 12-2/12-3"),
        (4, "유동팬", "16대 (동마다 4대)", "상시 운전"),
        (5, "히트펌프", "실내기 4 + 실외기 4", "10-1 냉방 / 10-2 난방 (외부 접점)"),
        (6, "포그 노즐 라인", "5줄 · 노즐 2 m 간격", "10-3 (10초 분무 / 50초 휴지)"),
        (7, "온습도 센서 (통풍형)", "S1 주 · S2 비교", "RS485 주소 1 / 4"),
        (8, "외부 기상대", "풍속·풍향·감우·우량·일사·적설", "주소 5 → 비·바람·눈에 창 닫음"),
        (9, "NFT 베드", "24대 × 거터 5 = 120개", "12 m · 주간 20 cm · 약 7,200주"),
        (10, "양액 탱크", "3,000 L · 플로트 3", "EC·pH·수온 주소 2 · 플로트 주소 3"),
        (11, "A·B 원액 · 산 탱크", "500 L × 2 + 산 100 L", "10-4 A · 10-5 B · 10-6 산 · 10-7 알칼리"),
        (12, "공급 헤더 · 회수 홈통", "베드 줄마다 (3곳씩)", "파랑 = 공급 · 청록 점선 = 회수"),
        (13, "순환펌프 · 원수 보충", "1.5 kW · 40 L/min", "11-0 (b접점) · 11-1"),
        (14, "제어반 CP-1", "자립형 W1000 × H1800", "④⑤⑥ 도면 참고"),
        (15, "육묘·확장 구역", "5 m × 30 m", "육묘 트레이 · 관수 2구역"),
        (16, "실내 광센서 L1", "PAR 광양자 · 생장점 위", "주소 6 → 실측 누적광량·투과율"),
        (17, "차광커튼", "천장 수평 · 50 % 망 · 0.4 kW", "12-4 펼침 / 12-5 걷음"),
        (18, "육묘 관수 밸브 V1·V2", "자동 가압펌프 + 전자밸브", "12-6 / 12-7 (일사 적산 관수)"),
    ]
    lx, ly = 1420, 196
    g.text(lx, ly - 14, "범례 (동그라미 번호 = 도면 표시)", size=15, weight=700)
    for i, (n_, name, qty, ctl) in enumerate(rows):
        ry_ = ly + i * 46
        g.rect(lx, ry_, 360, 42, fill="#fafafa" if i % 2 == 0 else "#fff", stroke=C["grid"])
        g.tag(lx + 18, ry_ + 21, n_)
        g.text(lx + 36, ry_ + 18, name, size=12, weight=600)
        g.text(lx + 352, ry_ + 18, qty, size=11, fill=C["muted"], anchor="end")
        g.text(lx + 36, ry_ + 35, ctl, size=11)

    yy = 1000
    for i, (col, dash, nm) in enumerate(((C["supply"], None, "양액 공급관 (상부)"), (C["return"], "7 4", "회수관 (바닥, 자연 낙하)"),
                                          (C["fog"], "4 3", "포그 배관"), (C["heat"], "3 3", "냉매 배관"),
                                          ("#c9a400", None, "천창"), ("#ef6c00", None, "측창"))):
        x_ = 40 + i * 215
        g.line(x_, yy, x_ + 36, yy, stroke=col, sw=4 if i >= 4 else 3, dash=dash)
        g.text(x_ + 44, yy + 4, nm, size=12)
    notes = [
        "· 한 동(8 m) 폭 구성: 통로 1.0 · 베드 1.6 · 중앙 통로 2.8 · 베드 1.6 · 통로 1.0 m. 회색 점선 = 연동 골(기둥·물받이) 선",
        "· 환기: 천창(따뜻한 공기 배출) → 측창(외기 유입) 순으로 열고, 다 열어도 더우면 끝벽 배기팬. 비·강풍이면 창을 닫고 팬·히트펌프로 대응",
        "· 거터는 회수 홈통 쪽(앞쪽)으로 1~2% 낮게. 회수관은 바닥 자연 낙하 → 탱크는 회수관보다 낮게 (필요하면 집수정 + 이송펌프)",
        "· 센서 S1·S2 는 생장점 높이, 통풍형 차광통 안. 히트펌프 바람·포그가 직접 닿지 않는 동 중앙에 설치. 광센서 L1 은 그림자 없는 곳, 수평으로",
        "· NFT 순환은 낮(일사 ≥ 100 W/m²) 상시, 밤·흐린 날은 15분 순환 / 15분 정지. 육묘 관수는 7~17시 일사 적산 150 J/cm² 마다",
        "· 난방 부하는 약 150~250 kW(외기 −10℃, 이중 피복, 보온커튼 여부) 로 크므로 히트펌프 용량·수전 용량은 설비 업체 계산으로 확정",
        "· 이 도면은 제어 시스템 배치 검토용 예시입니다. 실제 치수·장비 용량은 현장 실측과 설계로 확정하세요.",
    ]
    for i, t in enumerate(notes):
        g.text(40, 1040 + i * 24, t, size=12, fill=C["muted"])
    return g.save("1_plan.svg")


# =============================================================================
# 2. 양액 배관 흐름도
# =============================================================================
def nutrient() -> Path:
    g = Svg(1600, 860, "② 양액 배관 흐름도 — NFT 순환식 (500평, 거터 120개)",
            "괄호 안 = 제어 신호 (릴레이 주소-채널 / RS485 주소) · config/config.yaml 의 modbus 설정과 같음")

    def pipe(points, col=C["supply"], dash=None, arrow="sup", sw=3):
        d = "M" + " L".join(f"{x},{y}" for x, y in points)
        g.path(d, stroke=col, sw=sw, dash=dash, arrow=arrow)

    # 원수 계통
    g.box(40, 150, 150, 60, "원수", "지하수·상수")
    g.box(250, 150, 130, 60, "필터", "100 mesh")
    g.box(440, 140, 170, 80, "원수 보충 밸브", "40 L/min (릴레이 11-1)", stroke=C["supply"])
    pipe([(190, 180), (250, 180)])
    pipe([(380, 180), (440, 180)])
    # 포그 분기
    g.box(440, 260, 170, 70, "포그 고압 펌프", "(릴레이 10-3)", stroke=C["fog"])
    g.box(680, 260, 210, 70, "포그 노즐 라인", "5줄 · 노즐 약 100개", stroke=C["fog"])
    pipe([(315, 210), (315, 295), (440, 295)], col=C["fog"], arrow="fog")
    pipe([(610, 295), (680, 295)], col=C["fog"], arrow="fog")

    # 양액 탱크
    tx, ty, tw, th = 700, 420, 260, 250
    g.rect(tx, ty, tw, th, fill="#e3f2fd", stroke=C["supply"], sw=2.5, rx=10)
    g.text(tx + tw / 2, ty + 30, "양액 탱크 3,000 L", size=16, weight=700, anchor="middle")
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
        g.box(60, y, 140, 60, nm, "500 L" if i < 2 else "100 L", stroke=col)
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
    g.box(1040, 470, 160, 70, "순환 펌프 1.5 kW", "(릴레이 11-0, b접점)", stroke=C["supply"])
    g.box(1260, 470, 130, 70, "필터", "디스크 120 mesh")
    g.box(1260, 340, 130, 70, "유량계", "주소 3 · 기준 126 L/min", stroke=C["sensor"], size=12)
    g.box(1240, 180, 300, 90, "공급 헤더 3곳 → NFT 거터 120개", "거터당 1.5 L/min · 합계 180 L/min")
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
    g = Svg(1600, 1310, "③ 제어반·통신 결선도",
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
    g.line(300, by, 1570, by, stroke=C["rs485"], sw=4)
    g.text(1570, by - 10, "RS485 버스 (A/B 2선 + GND, 실드선, 양 끝 120Ω 종단저항)", size=12, fill=C["rs485"],
           anchor="end", weight=600)
    devices = [
        ("주소 1", "온습도 센서 S1", "온도·습도 x0.1"),
        ("주소 2", "EC·pH·수온", "EC·pH x0.01"),
        ("주소 3", "입력 모듈", "플로트 3 · 유량계"),
        ("주소 4 (예비)", "온습도 센서 S2", "비교·백업"),
        ("주소 5", "외부 기상대", "바람·비·일사·눈"),
        ("주소 6", "실내 광센서", "PAR µmol/m²/s"),
        ("주소 10", "릴레이 8채널", "환경·도징"),
        ("주소 11", "릴레이 8채널", "양액·표시등·천창"),
        ("주소 12", "릴레이 8채널", "측창·차광·관수"),
    ]
    centers = {}
    for i, (addr, nm, sub) in enumerate(devices):
        x = 260 + i * 145
        col = C["relay"] if "릴레이" in nm else C["sensor"]
        g.line(x + 67, by, x + 67, by + 50, stroke=C["rs485"], sw=2)
        g.rect(x, by + 50, 135, 80, fill="#fff", stroke=col, sw=2, rx=6)
        g.text(x + 67, by + 72, addr, size=12, weight=700, fill=C["rs485"], anchor="middle")
        g.text(x + 67, by + 95, nm, size=12, weight=600, anchor="middle")
        g.text(x + 67, by + 115, sub, size=10, fill=C["muted"], anchor="middle")
        centers[addr] = x + 67

    def group(title, chs, x0, y0, xc, cols=4, w=210):
        g.line(xc, by + 130, xc, y0 - 10, stroke=C["relay"], sw=2)
        g.line(x0, y0 - 10, xc, y0 - 10, stroke=C["relay"], sw=2)
        g.text(x0, y0 - 18, title, size=12, fill=C["relay"], weight=600)
        for i, (ch, nm, sub) in enumerate(chs):
            x = x0 + (i % cols) * (w + 20)
            y = y0 + (i // cols) * 80
            g.rect(x, y, w, 66, fill="#fff", stroke=C["relay"], sw=1.6, rx=6)
            g.text(x + 12, y + 24, ch, size=13, weight=700, fill=C["relay"])
            g.text(x + 62, y + 24, nm, size=13, weight=600)
            g.text(x + 12, y + 48, sub, size=11, fill=C["muted"])

    y0 = 590
    group("주소 10 릴레이 출력", [
        ("10-0", "배기팬 4대", "MC → 팬 (2단계 환기)"), ("10-1", "히트펌프 냉방", "RY-C → 외부 접점"),
        ("10-2", "히트펌프 난방", "RY-H → 외부 접점"), ("10-3", "포그 펌프", "MC → 고압 펌프"),
        ("10-4", "A 원액 펌프", "도징 펌프"), ("10-5", "B 원액 펌프", "도징 펌프"),
        ("10-6", "산 펌프", "도징 펌프"), ("10-7", "알칼리 펌프", "도징 펌프")], 60, y0, centers["주소 10"])
    group("주소 11 릴레이 출력", [
        ("11-0", "순환 펌프", "b접점 → MC (페일세이프)"), ("11-1", "원수 보충 밸브", "전자밸브 AC 220 V"),
        ("11-2", "양액 칠러", "MC"), ("11-3", "수온 히터", "MC"),
        ("11-4", "경보등·부저", "DC 24 V"), ("11-5", "자동운전등", "DC 24 V (10초마다 갱신)"),
        ("11-6", "천창 열림", "MC-RO (정회전)"), ("11-7", "천창 닫힘", "MC-RC (역회전)")], 60, y0 + 190,
          centers["주소 11"])
    group("주소 12 릴레이 출력", [
        ("12-0", "북측창 열림", "RY-AO → 개폐기 24 V"), ("12-1", "북측창 닫힘", "RY-AC (극성 반전)"),
        ("12-2", "남측창 열림", "RY-BO → 개폐기 24 V"), ("12-3", "남측창 닫힘", "RY-BC (극성 반전)"),
        ("12-4", "차광 펼침", "MC10 (정회전)"), ("12-5", "차광 걷음", "MC11 (역회전)"),
        ("12-6", "육묘 관수 V1", "전자밸브 AC 220 V"), ("12-7", "육묘 관수 V2", "전자밸브 AC 220 V")],
          560, y0 + 380, centers["주소 12"], cols=4, w=225)

    # 안전·운전 원칙
    g.rect(40, 1145, 1520, 140, fill="#fff8e1", stroke="#f9a825", sw=1.5, rx=8)
    g.text(60, 1173, "제어반 구성 원칙", size=14, weight=700)
    tips = [
        "1. 장비마다 수동/자동 전환 스위치 — 수동이면 제어 PC 와 무관하게 운전 (PC 고장 시 현장 운전 보장)",
        "2. 릴레이는 신호만, 모터·히터 전원은 전자접촉기(MC)+열동계전기로 — 냉방·난방 접점은 히트펌프 자체 인터록과 함께 사용",
        "3. 순환펌프는 최저 수위 플로트를 MC 코일에 직렬로 연결(공회전 하드 보호), 유량 스위치 → 경광등 직결",
        "4. RS485 는 데이지체인(한 줄 연결), 별 모양 분기 금지 · 동력선과 30 cm 이상 이격 · 실드는 한쪽만 접지",
        "5. 천창·측창·차광커튼 열림/닫힘(펼침/걷음)은 MC 기계식 인터록 + b접점 전기 인터록으로 동시 투입 불가, 모터 내장 리밋으로 끝에서 정지",
    ]
    for i, t in enumerate(tips):
        g.text(60, 1197 + i * 18, t, size=12)
    return g.save("3_control.svg")


if __name__ == "__main__":
    for f in (plan, nutrient, control):
        print(f())
