// 설계서(마크다운) → PDF.  도면 ④⑤⑥ 을 부록으로 붙인다.
//   cd docs && node make_pdf.js            → CONTROL_PANEL.pdf
// 필요: pandoc, playwright(크로미움)
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DOC = path.join(__dirname, 'CONTROL_PANEL.md');
const OUT = path.join(__dirname, 'CONTROL_PANEL.pdf');
const DRAWINGS = [
  ['layout/4_panel_door.png', '도면 ④ 제어반 문짝 배치도'],
  ['layout/5_panel_inside.png', '도면 ⑤ 제어반 내부 배치도'],
  ['layout/6_power_circuit.png', '도면 ⑥ 동력 단선도 + 제어 회로'],
];

const body = execFileSync('pandoc', ['-f', 'gfm', '-t', 'html', DOC], { encoding: 'utf8' });
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const appendix = DRAWINGS.map(([f, t]) =>
  `<section class="dwg"><h2>${t}</h2><img src="${f}"></section>`).join('\n');

const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><style>
@page { size: A4; margin: 16mm 14mm 18mm; }
@page dwg { size: A4 landscape; margin: 10mm; }
body { font-family: "Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", sans-serif; font-size: 10pt;
       line-height: 1.55; color: #1d2a22; }
h1 { font-size: 18pt; color: #1f5c3a; border-bottom: 3px solid #1f5c3a; padding-bottom: 6px; margin-top: 0; }
h2 { font-size: 13pt; color: #1f5c3a; border-left: 5px solid #4caf50; padding-left: 8px; margin-top: 22px;
     break-after: avoid; }
blockquote { break-inside: avoid; background: #f1f7f2; border-left: 4px solid #8bc34a; margin: 8px 0; padding: 6px 12px; }
table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 8.8pt; break-inside: auto; }
th { background: #1f5c3a; color: #fff; padding: 4px 6px; }
td { border: 1px solid #b9c6be; padding: 3px 6px; vertical-align: top; }
tr { break-inside: avoid; }
tr:nth-child(even) td { background: #f6faf7; }
code { background: #eef2ef; padding: 0 3px; border-radius: 3px; font-size: 8.8pt; }
pre { background: #f4f6f4; border: 1px solid #d5ddd7; padding: 8px; font-size: 8pt; line-height: 1.35;
      white-space: pre-wrap; break-inside: avoid; }
pre code { background: none; padding: 0; }
li { margin: 2px 0; }
.meta { color: #56665c; font-size: 9pt; margin-bottom: 10px; }
.dwg { page: dwg; break-before: page; text-align: center; }
.dwg h2 { text-align: left; margin-top: 0; }
.dwg img { max-width: 100%; max-height: 172mm; }
</style></head><body>
<div class="meta">500평 4연동 NFT 상추 온실 · 작성 ${today} · 가격·용량은 예시값(견적·명판으로 확인 필요)</div>
${body}
${appendix}
</body></html>`;

(async () => {
  const tmp = path.join(__dirname, '.control_panel_tmp.html');
  fs.writeFileSync(tmp, html);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + tmp, { waitUntil: 'networkidle' });
  await p.pdf({
    path: OUT, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#777">' +
      '제어반 CP-1 설계서 · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  await b.close();
  fs.unlinkSync(tmp);
  console.log(OUT);
})();
