// HTML 파일 → PDF (통합본 make_book.py 가 부름).  node html2pdf.js in.html out.pdf
const { chromium } = require('playwright');
(async () => {
  const [src, out] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + src, { waitUntil: 'networkidle' });
  await p.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  await b.close();
})();
