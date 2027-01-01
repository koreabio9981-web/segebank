"""스마트팜 설계서 통합본 PDF 1권 만들기.

    python docs/make_book.py    → docs/SmartFarm_설계서_통합본.pdf

구성: 표지 · 목차 · 1부 시스템 개요·운영(README) · 2부 제어반 설계서(CONTROL_PANEL.md)
      · 3부 설비 도면 ①~⑦ · 4부 품목 리스트(제어반·RD-03D) · 부록 GAP 기록 양식 견본
필요: pandoc, node + playwright(크로미움), LibreOffice(품목 리스트 PDF 갱신), pypdf, reportlab.
원본 문서를 고친 뒤 이 스크립트만 다시 실행하면 통합본이 갱신된다.
"""
from __future__ import annotations

import datetime as dt
import io
import subprocess
import tempfile
from pathlib import Path

from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas

DOCS = Path(__file__).resolve().parent
ROOT = DOCS.parent
OUT = DOCS / "SmartFarm_설계서_통합본.pdf"
TODAY = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(hours=9)).strftime("%Y-%m-%d")
TITLE = "500평 4연동 NFT 상추 온실 스마트팜 설계서"

DRAWINGS = [
    ("layout/1_plan.png", "① 평면 배치도"),
    ("layout/2_nutrient.png", "② 양액 계통도"),
    ("layout/3_control.png", "③ 제어 계통도"),
    ("layout/4_panel_door.png", "④ 제어반 문짝 배치도"),
    ("layout/5_panel_inside.png", "⑤ 제어반 내부 배치도"),
    ("layout/6_power_circuit.png", "⑥ 동력 단선도 + 제어 회로"),
    ("layout/7_node_schematic.png", "⑦ 사람 감지 노드 회로도"),
]
BOMS = [("bom/CP-1_panel_BOM.xlsx", "제어반 CP-1 품목 리스트"),
        ("bom/RD-03D_pilot_BOM.xlsx", "RD-03D 사람 감지 시범 설치 품목 리스트"),
        ("bom/RD-03D_node_partlist.xlsx", "사람 감지 노드 파트 리스트 (조립용)")]

CSS = """
@page { size: A4; margin: 16mm 14mm 16mm; }
@page land { size: A4 landscape; margin: 10mm; }
body { font-family: "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", sans-serif; font-size: 10pt;
       line-height: 1.55; color: #1d2a22; }
h1 { font-size: 17pt; color: #1f5c3a; border-bottom: 3px solid #1f5c3a; padding-bottom: 6px; margin-top: 0; }
h2 { font-size: 13pt; color: #1f5c3a; border-left: 5px solid #4caf50; padding-left: 8px; margin-top: 20px;
     break-after: avoid; }
h3 { font-size: 11pt; color: #2e5d40; break-after: avoid; }
blockquote { break-inside: avoid; background: #f1f7f2; border-left: 4px solid #8bc34a; margin: 8px 0;
             padding: 6px 12px; }
table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 8.8pt; }
th { background: #1f5c3a; color: #fff; padding: 4px 6px; }
td { border: 1px solid #b9c6be; padding: 3px 6px; vertical-align: top; }
tr { break-inside: avoid; }
tr:nth-child(even) td { background: #f6faf7; }
code { background: #eef2ef; padding: 0 3px; border-radius: 3px; font-size: 8.8pt; }
pre { background: #f4f6f4; border: 1px solid #d5ddd7; padding: 8px; font-size: 8pt; line-height: 1.35;
      white-space: pre-wrap; break-inside: avoid; }
pre code { background: none; padding: 0; }
img { max-width: 100%; max-height: 120mm; display: block; margin: 8px auto; break-inside: avoid; }
a { color: inherit; text-decoration: none; }
.land { page: land; break-before: page; text-align: center; }
.land h2 { text-align: left; margin-top: 0; }
.land img { max-height: 172mm; }
.cover { height: 255mm; display: flex; flex-direction: column; justify-content: center; }
.cover .band { background: #1f5c3a; color: #fff; padding: 28px 30px; border-radius: 6px; }
.cover .band h1 { color: #fff; border: 0; font-size: 21pt; margin: 0 0 8px; }
.cover .band p { margin: 0; font-size: 12pt; opacity: .9; }
.cover table { margin-top: 36px; font-size: 10.5pt; }
.cover td:first-child { width: 32mm; background: #e3f1e5; font-weight: 700; }
.part { height: 255mm; display: flex; flex-direction: column; justify-content: center; }
.part .no { color: #4caf50; font-size: 16pt; font-weight: 700; }
.part h1 { font-size: 26pt; border: 0; }
.part p { color: #56665c; font-size: 11pt; }
.toc td { border: 0; border-bottom: 1px dotted #9aa8a1; padding: 6px 4px; font-size: 11pt; }
.toc tr:nth-child(even) td { background: none; }
.toc td.pg { text-align: right; width: 18mm; }
.toc tr.pt td { font-weight: 700; color: #1f5c3a; padding-top: 14px; }
.toc td.sub { padding-left: 18px; }
.note { color: #56665c; font-size: 9pt; }
"""


def page(body: str) -> str:
    return f'<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>{CSS}</style></head><body>{body}</body></html>'


def render(html: str, base: Path, tmp: Path, name: str) -> Path:
    """base 폴더에 HTML 을 써서 상대 경로 그림이 보이게 한 뒤 PDF 로."""
    src = base / f".book_{name}.html"
    out = tmp / f"{name}.pdf"
    src.write_text(page(html), encoding="utf-8")
    try:
        subprocess.run(["node", str(DOCS / "html2pdf.js"), str(src), str(out)], check=True)
    finally:
        src.unlink()
    return out


def md(path: Path, demote: bool = False) -> str:
    args = ["pandoc", "-f", "gfm", "-t", "html", str(path)]
    if demote:
        args.insert(1, "--shift-heading-level-by=0")
    return subprocess.run(args, check=True, capture_output=True, text=True).stdout


def divider(no: str, title: str, desc: str) -> str:
    return f'<section class="part"><div class="no">{no}</div><h1>{title}</h1><p>{desc}</p></section>'


def xlsx_pdf(xlsx: Path, tmp: Path) -> Path:
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(tmp), str(xlsx)],
                   check=True, capture_output=True)
    return tmp / (xlsx.stem + ".pdf")


def stamp(writer: PdfWriter, skip: int) -> None:
    """모든 쪽 오른쪽 아래에 통합본 쪽 번호 (표지 제외). 원본 PDF 자체 쪽 번호와 겹치지 않게 구석에."""
    total = len(writer.pages)
    for i, pg in enumerate(writer.pages):
        if i < skip:
            continue
        w, h = float(pg.mediabox.width), float(pg.mediabox.height)
        buf = io.BytesIO()
        c = canvas.Canvas(buf, pagesize=(w, h))
        c.setFont("Helvetica", 8)
        c.setFillGray(0.35)
        c.drawRightString(w - 22, 14, f"{i + 1} / {total}")
        c.save()
        buf.seek(0)
        pg.merge_page(PdfReader(buf).pages[0])


def main() -> None:
    with tempfile.TemporaryDirectory() as t:
        tmp = Path(t)
        # 본문 조각 (쪽 수를 알아야 목차를 만들 수 있으므로 먼저 렌더링)
        parts: list[tuple[str, str, list[Path], list[tuple[str, int]]]] = []

        readme = md(ROOT / "README.md")
        p1 = [render(divider("제1부", "시스템 개요·운영",
                             "센서·제어 구조, 제어 규칙, 설정 화면, 영농일지, 시뮬레이션, 실행 방법, 현장 점검"),
                     DOCS, tmp, "d1"),
              render(readme, ROOT, tmp, "readme")]
        parts.append(("제1부 시스템 개요·운영", "README", p1, []))

        cp = md(DOCS / "CONTROL_PANEL.md")
        p2 = [render(divider("제2부", "제어반 CP-1 설계서",
                             "설계 원칙 · 장비 용량 · 부하 계산 · 부품표 · 제작·시운전 체크리스트 · 프로그램 연동 · 기상대"),
                     DOCS, tmp, "d2"),
              render(cp, DOCS, tmp, "cp")]
        parts.append(("제2부 제어반 CP-1 설계서", "CONTROL_PANEL", p2, []))

        dw = "".join(f'<section class="land"><h2>도면 {t}</h2><img src="{f}"></section>' for f, t in DRAWINGS)
        p3 = [render(divider("제3부", "설비 도면", "① 평면 · ② 양액 · ③ 제어 계통 · ④ 문짝 · ⑤ 내부 · ⑥ 단선도"),
                     DOCS, tmp, "d3"),
              render(dw, DOCS, tmp, "dwg")]
        parts.append(("제3부 설비 도면", "DWG", p3, [("도면 " + t, 1) for _, t in DRAWINGS]))

        p4 = [render(divider("제4부", "품목 리스트",
                             "단가는 추정값(부가세 별도) — 구매 전 견적 확인. 원본 엑셀: docs/bom/"), DOCS, tmp, "d4")]
        subs4 = []
        for f, title in BOMS:
            pdf = xlsx_pdf(DOCS / f, tmp)
            subs4.append((title, len(PdfReader(pdf).pages)))
            p4.append(pdf)
        parts.append(("제4부 품목 리스트", "BOM", p4, subs4))

        p5 = [render(divider("부록", "GAP 기록 양식 견본",
                             "영농일지 → 엑셀 내보내기 결과 예시 (표지 · 영농일지 · 농약 · 비료 · 양액조성 · 정식 · 수확출하 · 위생 · 용수검사 · 교육 · 작업관찰 · 환경자동기록)"),
                      DOCS, tmp, "d5"),
              DOCS / "GAP_record_sample.pdf"]
        parts.append(("부록 GAP 기록 양식 견본", "GAP", p5, []))

        # 목차: 표지 1쪽 + 목차 1쪽 뒤부터 시작
        start = 3
        rows, bookmarks = [], []
        for title, _, files, subs in parts:
            rows.append(f'<tr class="pt"><td>{title}</td><td class="pg">{start}</td></tr>')
            bookmarks.append((title, start - 1, []))
            if subs and title.startswith("제3부"):
                for k, (s, _) in enumerate(subs):
                    p = start + 1 + k
                    rows.append(f'<tr><td class="sub">{s}</td><td class="pg">{p}</td></tr>')
                    bookmarks[-1][2].append((s, p - 1))
            elif subs:
                p = start + 1
                for s, n in subs:
                    rows.append(f'<tr><td class="sub">{s}</td><td class="pg">{p}</td></tr>')
                    bookmarks[-1][2].append((s, p - 1))
                    p += n
            start += sum(len(PdfReader(str(f)).pages) for f in files)

        cover = f"""<section class="cover"><div class="band"><h1>{TITLE}</h1>
<p>환경·양액 자동 제어 · 제어반 · 설비 도면 · 품목 리스트 통합본</p></div>
<table><tr><td>대상</td><td>500평(1,664 ㎡) 4연동 비닐온실 32 m × 52 m, NFT 상추, 천창·측창·차광 자동 개폐</td></tr>
<tr><td>구성</td><td>제1부 시스템 개요·운영 · 제2부 제어반 설계서 · 제3부 도면 ①~⑥ · 제4부 품목 리스트 · 부록 GAP 양식</td></tr>
<tr><td>작성일</td><td>{TODAY}</td></tr>
<tr><td>총 쪽수</td><td>{start - 1}쪽</td></tr>
<tr><td>유의</td><td>부하·가격·용량은 예시값입니다. 장비 명판·견적·전기공사업체 확인 후 확정하세요.</td></tr></table>
</section>"""
        toc = f'<h1>목차</h1><table class="toc">{"".join(rows)}</table>' \
              f'<p class="note">※ 쪽 번호는 각 쪽 오른쪽 아래 숫자 기준입니다. 품목 리스트·GAP 양식은 원본 PDF 를 그대로 붙여 자체 쪽 번호가 따로 있습니다.</p>'
        front = [render(cover, DOCS, tmp, "cover"), render(toc, DOCS, tmp, "toc")]
        assert [len(PdfReader(str(f)).pages) for f in front] == [1, 1], "표지·목차가 1쪽을 넘음 → 쪽 번호 어긋남"

        w = PdfWriter()
        for f in front + [f for _, _, files, _ in parts for f in files]:
            w.append(str(f))
        stamp(w, skip=1)
        for title, idx, subs in bookmarks:
            parent = w.add_outline_item(title, idx)
            for s, i in subs:
                w.add_outline_item(s, i, parent=parent)
        w.add_metadata({"/Title": TITLE + " 통합본"})
        with open(OUT, "wb") as fh:
            w.write(fh)
        print(OUT, len(w.pages), "쪽")


if __name__ == "__main__":
    main()
