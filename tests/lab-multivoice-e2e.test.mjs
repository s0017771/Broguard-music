// 악보연구소: 다중 성부 재분석 — [V:이름] 줄 형식 + V:이름 블록 형식(score2abc 출력) 모두 지원
// 실행: node tests/lab-multivoice-e2e.test.mjs
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const server = createServer((req, res) => {
  const path = join(root, req.url.split('?')[0].replace(/^\//, '') || 'index.html');
  if (!existsSync(path)) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'Content-Type': extname(path) === '.html' ? 'text/html; charset=utf-8' : 'text/plain' });
  res.end(readFileSync(path));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const ABCJS_CANDIDATES = [
  join(root, 'node_modules/abcjs/dist/abcjs-basic-min.js'),
  '/tmp/claude-0/-home-user-Broguard-music/c040e24c-4a69-5b46-9c8e-25ca04c1bca0/scratchpad/node_modules/abcjs/dist/abcjs-basic-min.js'
];
const abcjsPath = ABCJS_CANDIDATES.find(existsSync);
const abcjsSrc = abcjsPath ? readFileSync(abcjsPath, 'utf8') : null;

const browser = await chromium.launch();
let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log(`ok - ${name}`); }
  catch (e) { failures++; console.error(`NOT OK - ${name}\n  ${e.message}`); }
}

// 재분석 성공 메시지는 직후 재렌더로 비워질 수 있어 상태 변화 이력을 지켜본다
async function arrangeAndHistory(page, abc) {
  await page.evaluate(() => {
    window.__st = [];
    const el = document.getElementById('status');
    new MutationObserver(() => window.__st.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await page.fill('#abcInput', abc);
  await page.evaluate(() => document.getElementById('arrangeBtn').click());
  await page.waitForFunction(() => window.__st.length > 0, undefined, { timeout: 5000 });
  await page.waitForTimeout(300);
  return page.evaluate(() => window.__st.join(' || '));
}

const BLOCK_FORM = ['X:1', 'T:블록형식', 'M:4/4', 'L:1/8', 'Q:1/4=90', 'V:1 treble', 'V:2 bass', 'K:C',
  'V:1', '"C" C2 E2 G2 c2 | "G" d2 B2 G2 A2 |', '"F" A2 F2 A2 c2 | "C" c4 z4 |',
  'V:2', 'C,4 G,4 | G,4 D4 |', 'F,4 A,4 | C,4 z4 |'].join('\n');

const INLINE_FORM = ['X:1', 'T:인라인형식', 'M:4/4', 'L:1/8', 'K:C',
  '[V:1] "C" C2 E2 G2 c2 | "G" d2 B2 G2 A2 |',
  '[V:2] C,4 G,4 | G,4 D4 |'].join('\n');

if (abcjsSrc) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/abcjs.*\.js/, r => r.fulfill({ contentType: 'application/javascript', body: abcjsSrc }));
  await page.goto(`${base}/lab.html`, { waitUntil: 'domcontentloaded' });

  await check('lab.html: V:이름 블록 형식(score2abc 출력)도 재분석된다', async () => {
    const hist = await arrangeAndHistory(page, BLOCK_FORM);
    assert.ok(/재분석 완료/.test(hist), '재분석 완료 메시지: ' + hist.slice(0, 120));
    assert.ok(/C G F C/.test(hist), '적힌 코드 기호 존중(C G F C): ' + hist.slice(0, 120));
    assert.ok(!/해석할 수 없|찾지 못했/.test(hist), '오류 없음');
  });

  await check('lab.html: 기존 [V:이름] 줄 형식도 그대로 재분석된다', async () => {
    const hist = await arrangeAndHistory(page, INLINE_FORM);
    assert.ok(/재분석 완료/.test(hist), '재분석 완료: ' + hist.slice(0, 120));
    assert.ok(!/해석할 수 없|찾지 못했/.test(hist), '오류 없음');
  });

  await check('심각한 JS 오류가 없다', async () => {
    assert.deepEqual(errors, [], errors.join(' / '));
  });
  await page.close();
} else {
  console.log('# abcjs 로컬 사본 없음 — 건너뜀');
}

await browser.close();
server.close();
console.log(failures ? `\n${failures}개 실패` : '\n연구소 다중 성부 E2E 전체 통과');
process.exit(failures ? 1 : 0);
