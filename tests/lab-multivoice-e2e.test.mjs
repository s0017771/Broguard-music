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

// score2abc(xml2abc) 실전 모양: V: 블록 + 줄 끝 마디번호 주석(%4, %8) + 가사(w:) 줄
const BLOCK_FORM = ['X:1', 'T:블록형식', 'M:4/4', 'L:1/8', 'Q:1/4=90', '%%score {RH LH}',
  'V:RH treble', 'V:LH bass', 'K:C',
  'V:RH', '"C" C2 E2 G2 c2 | "G" d2 B2 G2 A2 | "F" A2 F2 A2 c2 | "C" c4 z4 | %4',
  'w: 라 라 라 라 라 라 라 라',
  '"F" f2 e2 d2 c2 | "G" d2 e2 f2 g2 | "C" e2 c2 G2 E2 | "C" c8 | %8',
  'V:LH', 'C,4 G,4 | G,4 D4 | F,4 A,4 | C,4 z4 | %4', 'F,8 | G,8 | C,8 | C,8 | %8'].join('\n');

const INLINE_FORM = ['X:1', 'T:인라인형식', 'M:4/4', 'L:1/8', 'K:C',
  '[V:1] "C" C2 E2 G2 c2 | "G" d2 B2 G2 A2 |',
  '[V:2] C,4 G,4 | G,4 D4 |'].join('\n');

if (abcjsSrc) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/abcjs.*\.js/, r => r.fulfill({ contentType: 'application/javascript', body: abcjsSrc }));
  await page.goto(`${base}/lab.html`, { waitUntil: 'domcontentloaded' });

  await check('lab.html: V:이름 블록 형식(score2abc 출력) — 마디번호 주석·가사 줄이 있어도 전곡 재분석', async () => {
    const hist = await arrangeAndHistory(page, BLOCK_FORM);
    assert.ok(/재분석 완료/.test(hist), '재분석 완료 메시지: ' + hist.slice(0, 140));
    assert.ok(/C G F C F G C C/.test(hist), '8마디 코드 전부 존중(첫 % 주석에서 잘리지 않음): ' + hist.slice(0, 140));
    assert.ok(!/해석할 수 없|찾지 못했/.test(hist), '오류 없음');
    const bars = (await page.inputValue('#abcInput')).split('\n').filter(l => /^\[V:RH\]/.test(l))
      .join(' ').split('|').filter(s2 => /[A-Ga-g]/.test(s2)).length;
    assert.ok(bars >= 8, '재생성된 악보도 8마디 유지: ' + bars + '마디');
  });

  await check('lab.html: 단선율 + 줄 끝 % 주석도 전곡 분석(주석이 곡을 삼키지 않음)', async () => {
    const SOLO = ['X:1', 'T:주석단선율', 'M:4/4', 'L:1/8', 'K:C',
      'C2 E2 G2 c2 | d2 B2 G2 A2 | %2', 'A2 F2 A2 c2 | c4 z4 | %4',
      'e2 g2 e2 c2 | d2 f2 d2 B2 | %6', 'c2 G2 E2 C2 | C8 | %8'].join('\n');
    const hist = await arrangeAndHistory(page, SOLO);
    assert.ok(/자동 반주 완료/.test(hist), '자동 반주 완료: ' + hist.slice(0, 120));
    const chords = (hist.match(/추정 코드: ([^·]+)/) || [, ''])[1].trim().split(/\s+/).length;
    assert.ok(chords >= 8, '8마디 모두 코드 추정(잘림 없음): ' + chords + '개 — ' + hist.slice(0, 140));
  });

  await check('lab.html: 라라라 실전 재현(이음줄·슬러·임시표·도돌이·중간 코드) 16마디 전곡 + 주석 보존 + 왕복', async () => {
    const REAL = ['X:1', 'T:라라라재현', 'C:SG 워너비', 'L:1/8', 'M:4/4', 'Q:1/4=80',
      '%%score {RH LH}', 'V:RH clef=treble', 'V:LH clef=bass', 'K:C',
      'V:RH',
      ' CC CC/C/- CDEC | G4 z2 EF | GGGG A/-A/G FE/E/- | "C" D4 z2 EF | %4',
      '"Am" cc/c/- c/B/A/-A/- A2 Ac | dd/d/- dd/d/- A2 z2 | FF F/-F/F/F/-F/- FFAc | d4 GA | %8',
      ' gf/f/- f/ef/- f2 cd |"C" fe/e/- e/de/-"Am" e2 z2 |"D" dd/d/- dd/d/- dd ed/d/- | d4 z2 GA | %12',
      ' (fe) e2 z ega | (ed) d2 z2 _ee | c4 z _e e2 |"C" c4 z4 :| %16',
      'V:LH',
      ' C,8 | C,8 | C,8 | C,8 | %4', ' A,,8 | D,8 | F,,8 | D,8 | %8',
      ' G,,8 | F,8 | D,8 | G,8 | %12', ' C,8 | D,8 | C,8 | C,8 | %16'].join('\n');
    const hist = await arrangeAndHistory(page, REAL);
    assert.ok(/재분석 완료/.test(hist), '재분석 완료: ' + hist.slice(0, 140));
    assert.ok(/\.\.\./.test(hist), '코드가 8개 넘음(16마디 전곡): ' + hist.slice(0, 140));
    const regen = await page.inputValue('#abcInput');
    const bars = regen.split('\n').filter(l => /^\[V:RH\]/.test(l))
      .join(' ').split('|').filter(s2 => /[A-Ga-g]/.test(s2)).length;
    assert.equal(bars, 16, '재생성 악보 16마디: ' + bars);
    assert.ok(/%4\b/.test(regen) && /%16\b/.test(regen), '마디번호 주석 보존(%4…%16)');
    // 왕복: 재생성본을 다시 재분석해도 16마디 그대로
    const hist2 = await arrangeAndHistory(page, regen);
    assert.ok(/재분석 완료/.test(hist2), '왕복 재분석 성공');
    const bars2 = (await page.inputValue('#abcInput')).split('\n').filter(l => /^\[V:RH\]/.test(l))
      .join(' ').split('|').filter(s2 => /[A-Ga-g]/.test(s2)).length;
    assert.equal(bars2, 16, '왕복 후에도 16마디 유지: ' + bars2);
  });

  await check('lab.html: 적힌 코드(C7·G/B·Am7·N.C.)는 글자 그대로 유지, 「코드만 다시」를 눌러야 추정 코드로 바뀐다', async () => {
    const CHORDED = ['X:1', 'T:코드유지', 'M:4/4', 'L:1/8', 'K:C',
      '"C7" C2 E2 G2 _B2 | "G/B" B,2 D2 G2 D2 | "Am7" A2 c2 e2 g2 | "N.C." c8 |'].join('\n');
    const hist = await arrangeAndHistory(page, CHORDED);
    assert.ok(/적힌 코드 기호를 글자 그대로 유지/.test(hist), '유지 안내: ' + hist.slice(0, 140));
    assert.ok(/C7 G\/B Am7 N\.C\./.test(hist), '원문 코드 나열: ' + hist.slice(0, 140));
    const regen = await page.inputValue('#abcInput');
    assert.ok(regen.includes('"C7"') && regen.includes('"G/B"') && regen.includes('"Am7"') && regen.includes('"N.C."'),
      '재생성 악보에 코드 기호가 글자 그대로: ' + regen);
    assert.ok(/\[V:LH\]/.test(regen), '그 코드를 따라가는 베이스 성부 생성');
    /* 「코드만 다시」 → 이때만 추정 코드로 교체 */
    await page.evaluate(() => { window.__st = []; document.getElementById('regenChordBtn').click(); });
    await page.waitForFunction(() => window.__st.length > 0, undefined, { timeout: 5000 });
    const regen2 = await page.inputValue('#abcInput');
    assert.ok(!regen2.includes('"C7"') && /"[A-G]/.test(regen2),
      '코드만 다시 후에는 추정 코드로 교체: ' + regen2.split('\n').filter(l => /^\[V:RH\]/.test(l)).join(' / '));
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
