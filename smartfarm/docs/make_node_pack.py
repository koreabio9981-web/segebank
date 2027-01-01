"""사람 감지 노드 기술자료 1권 + 소스 묶음 만들기.

    python docs/make_node_pack.py
      → docs/node_pack/RD-03D_노드_기술자료.pdf   (표지 · 회로도 ⑦ · 파트 리스트 · 펌웨어 설명 · 소스 전문)
      → docs/node_pack/RD-03D_node_pack.zip       (회로도 SVG·PNG · 파트 리스트 · 기술자료 PDF · 펌웨어 소스·시험)

회로도: docs/layout/make_node_schematic.py, 파트 리스트: docs/bom/make_node_partlist.py, 펌웨어: firmware/.
"""
from __future__ import annotations

import html
import subprocess
import tempfile
import zipfile
from pathlib import Path

from pypdf import PdfReader, PdfWriter

from make_book import DOCS, ROOT, TODAY, md, render, stamp, xlsx_pdf

OUT = DOCS / "node_pack"
FW = ROOT / "firmware"
SOURCES = [FW / "rd03d_node/rd03d_node.ino", FW / "rd03d_node/rd03d.h", FW / "rd03d_node/modbus_rtu.h",
           FW / "rd03d_node/node_logic.h", FW / "test/test_node.cpp", ROOT / "app/presence.py"]
SCH = DOCS / "layout/7_node_schematic"
PL = DOCS / "bom/RD-03D_node_partlist.xlsx"


def build_pdf(tmp: Path) -> Path:
    rows = [("대상", "500평 4연동 NFT 상추 온실 — 사람 감지 노드 P1·P2·P3 (Modbus 주소 7·8·9)"),
            ("구성", "ATmega2560 (Mega 2560 PRO) · RD-03D 24 GHz 레이더 · MAX485 RS485"),
            ("펌웨어", "firmware/rd03d_node v1.0.0 (플래시 약 9 KB · RAM 약 1.4 KB, avr-gcc 빌드 확인)"),
            ("수록", "1. 회로도 ⑦  2. 파트 리스트  3. 펌웨어 설명(배선·레지스터·시험)  4. 소스 전문"),
            ("상태", "시범용 — 실물 레이더·보드 시험 후 확정"), ("작성", TODAY)]
    cover = ('<section class="cover"><div class="band"><h1>사람 감지 노드 기술자료</h1>'
             '<p>회로도 · 파트 리스트 · 펌웨어 소스</p></div><table>'
             + "".join(f"<tr><td>{k}</td><td>{v}</td></tr>" for k, v in rows) + "</table></section>")
    sch = f'<section class="land"><h2>1. 회로도 ⑦</h2><img src="{SCH.name}.png"></section>'
    guide = '<h1 style="break-before:page">3. 펌웨어 설명</h1>' + md(FW / "README.md").replace("<h1", "<h2").replace("</h1>", "</h2>")
    src = '<h1 style="break-before:page">4. 소스 전문</h1>'
    for f in SOURCES:
        text = f.read_text(encoding="utf-8")
        src += (f'<h2>{f.relative_to(ROOT)} <span class="note">({len(text.splitlines())}줄)</span></h2>'
                f'<pre style="break-inside:auto;font-size:7.2pt"><code>{html.escape(text)}</code></pre>')
    a = render(cover + sch, SCH.parent, tmp, "np_a")
    b = render(guide + src, FW, tmp, "np_b")
    pl = xlsx_pdf(PL, tmp)
    w = PdfWriter()
    for part, title in ((a, None), (pl, "2. 파트 리스트"), (b, None)):
        start = len(w.pages)
        for pg in PdfReader(str(part)).pages:
            w.add_page(pg)
        if title:
            w.add_outline_item(title, start)
    w.add_outline_item("1. 회로도 ⑦", 1)
    stamp(w, 1)
    out = OUT / "RD-03D_노드_기술자료.pdf"
    with open(out, "wb") as fh:
        w.write(fh)
    return out


def main() -> None:
    OUT.mkdir(exist_ok=True)
    subprocess.run(["python", str(DOCS / "layout/make_node_schematic.py")], check=True, cwd=DOCS / "layout")
    subprocess.run(["python", str(DOCS / "bom/make_node_partlist.py")], check=True)
    with tempfile.TemporaryDirectory() as t:
        pdf = build_pdf(Path(t))
    z = OUT / "RD-03D_node_pack.zip"
    files = [pdf, SCH.with_suffix(".svg"), SCH.with_suffix(".png"), PL, PL.with_suffix(".pdf"), FW / "README.md"]
    files += sorted(p for p in FW.rglob("*") if p.is_file() and p.suffix in {".ino", ".h", ".cpp"})
    files += [ROOT / "app/presence.py"]
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in files:
            arc = f.relative_to(ROOT) if f.is_relative_to(ROOT) else f.name
            zf.write(f, f"RD-03D_node_pack/{arc}")
    print(pdf, len(PdfReader(str(pdf)).pages), "쪽")
    print(z, f"{z.stat().st_size // 1024} KB, 파일 {len(files)}개")


if __name__ == "__main__":
    main()
