// 사용법: node practice_check.js 악보.abc [악보2.abc ...]   (playwright와 크로미움 필요: npx playwright install chromium)
// 피아노 교실(practice.html)의 parseSong()으로 악보를 읽어, 오른손과 왼손의 길이(칸 수)가 같은지 확인한다.
// 다르면 피아노 교실에서 두 손이 어긋난다.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const repo = path.resolve(__dirname, '..', '..');
  const abcjs = fs.readFileSync(require.resolve('abcjs/dist/abcjs-basic-min.js'), 'utf8');
  const b = await chromium.launch(); const page = await b.newPage();
  await page.route(/^https?:\/\//, r => /abcjs/.test(r.request().url())
    ? r.fulfill({ contentType: 'application/javascript', body: abcjs }) : r.fulfill({ status: 404, body: '' }));
  await page.goto('file:///' + path.join(repo, 'practice.html').replace(/\\/g, '/').replace(/^\//, ''), { waitUntil: 'domcontentloaded' });
  for (const f of process.argv.slice(2)) {
    const r = await page.evaluate((a) => {
      const s = window.__practice.parseSong(a);
      const end = q => (q || []).reduce((m, n) => Math.max(m, n.start + n.len), 0);
      return { rh: end(s.seq), lh: end(s.bassSeq) };
    }, fs.readFileSync(f, 'utf8'));
    console.log(`${path.basename(f)}: 오른손 ${r.rh}칸 · 왼손 ${r.lh}칸 ${r.rh === r.lh ? '(같음)' : '← 다름'}`);
  }
  await b.close();
})();
