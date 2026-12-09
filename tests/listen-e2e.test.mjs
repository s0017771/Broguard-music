// 청음 교실(listen.html) E2E — 문제 생성·판정·통계·건반·키 입력
// 실행: node tests/listen-e2e.test.mjs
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

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
// 피아노 샘플 CDN은 샌드박스에서 막혀 있어도 합성음으로 대체되어야 함 — fetch 실패는 무해
await page.route(/paulrosen\.github\.io/, r => r.abort());
await page.goto(`${base}/listen.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__listen);

let failures = 0;
async function check(name, fn) {
  try { await fn(); console.log(`ok - ${name}`); }
  catch (e) { failures++; console.error(`NOT OK - ${name}\n  ${e.message}`); }
}

await check('한 음: 범위 안에서 문제가 나오고, 오답은 유지·정답은 해결로 통계 반영', async () => {
  await page.selectOption('#modeSel', 'single');
  await page.selectOption('#rangeSel', 'r5');
  await page.uncheck('#autoChk');
  const st = await page.evaluate(() => { window.__listen.newQuestion(); return window.__listen.state(); });
  assert.equal(st.q.mode, 'single');
  assert.equal(st.q.notes.length, 1);
  assert.ok([60, 62, 64, 65, 67].includes(st.q.notes[0]), '도~솔 범위: ' + st.q.notes[0]);
  const target = st.q.notes[0];
  const wrong = target === 60 ? 62 : 60;
  const afterWrong = await page.evaluate(m => { window.__listen.answer(m); return window.__listen.state(); }, wrong);
  assert.equal(afterWrong.q.solved, false, '오답이면 안 끝남');
  assert.equal(afterWrong.q.firstTry, false, '오답 기록');
  const afterRight = await page.evaluate(m => { window.__listen.answer(m); return window.__listen.state(); }, target);
  assert.equal(afterRight.q.solved, true, '정답이면 해결');
  assert.equal(afterRight.stats.total, 1, '푼 문제 1');
  assert.equal(afterRight.stats.correct, 0, '다시 친 적이 있어 맞힘 0');
  assert.equal(afterRight.stats.streak, 0, '연속 0');
});

await check('한 음: 첫 시도 정답이면 맞힘·연속이 오르고 최고 기록이 저장된다', async () => {
  for (let i = 0; i < 2; i++) {
    const st = await page.evaluate(() => { window.__listen.newQuestion(); return window.__listen.state(); });
    await page.evaluate(m => window.__listen.answer(m), st.q.notes[0]);
  }
  const st = await page.evaluate(() => window.__listen.state());
  assert.equal(st.stats.total, 3);
  assert.equal(st.stats.correct, 2);
  assert.equal(st.stats.streak, 2);
  assert.equal(st.stats.best, 2, '최고 연속 갱신');
  const saved = await page.evaluate(() => localStorage.getItem('listen-best-single-r5'));
  assert.equal(saved, '2', 'localStorage 저장');
});

await check('멜로디 받아치기: 순서대로 쳐야 하고 틀리면 그 자리에 머문다', async () => {
  await page.selectOption('#modeSel', 'melody');
  await page.selectOption('#rangeSel', 'r8');
  await page.selectOption('#lenSel', '3');
  await page.uncheck('#autoChk');
  const st = await page.evaluate(() => { window.__listen.newQuestion(); return window.__listen.state(); });
  assert.equal(st.q.notes.length, 3);
  for (let i = 1; i < 3; i++) assert.ok(Math.abs(st.q.notes[i] - st.q.notes[i - 1]) <= 7, '도약 5도 이내');
  const [a, b, c] = st.q.notes;
  const wrong = [60, 62, 64, 65, 67, 69, 71, 72].find(m => m !== b);
  await page.evaluate(m => window.__listen.answer(m), a);
  const mid = await page.evaluate(m => { window.__listen.answer(m); return window.__listen.state(); }, wrong === a ? (b === 60 ? 62 : 60) : wrong);
  // b와 같은 음을 '오답'으로 던졌을 가능성 제거: pos가 1 또는 2면 OK, 틀렸으면 1에 머묾
  if (mid.q.pos === 1) assert.equal(mid.q.firstTry, false, '오답 기록');
  await page.evaluate(ns => { const s = window.__listen.state(); for (let i = s.q.pos; i < ns.length; i++) window.__listen.answer(ns[i]); }, st.q.notes);
  const done = await page.evaluate(() => window.__listen.state());
  assert.equal(done.q.solved, true, '순서대로 다 치면 해결');
});

await check('화음: 세 음을 순서 상관없이 모두 치면 정답, 엉뚱한 음은 오답 기록', async () => {
  await page.selectOption('#modeSel', 'chord');
  await page.uncheck('#autoChk');
  const st = await page.evaluate(() => { window.__listen.newQuestion(); return window.__listen.state(); });
  assert.equal(st.q.notes.length, 3);
  assert.equal(st.q.remaining.length, 3);
  const notChord = [60, 61, 62, 63, 64, 65, 66].find(m => !st.q.notes.includes(m));
  await page.evaluate(m => window.__listen.answer(m), notChord);
  const rev = [...st.q.notes].reverse();
  const done = await page.evaluate(ns => { ns.forEach(n => window.__listen.answer(n)); return window.__listen.state(); }, rev);
  assert.equal(done.q.solved, true, '역순으로 쳐도 해결');
  assert.equal(done.q.firstTry, false, '엉뚱한 음이 있었으니 맞힘은 아님');
});

await check('정답 보기: 오답으로 기록되고 답이 표시된다', async () => {
  await page.selectOption('#modeSel', 'single');
  await page.selectOption('#rangeSel', 'r3');
  await page.uncheck('#autoChk');
  const before = await page.evaluate(() => { window.__listen.newQuestion(); return window.__listen.state(); });
  const st = await page.evaluate(() => { window.__listen.reveal(); return window.__listen.state(); });
  assert.equal(st.q.revealed, true);
  assert.equal(st.stats.streak, 0);
  assert.equal(st.stats.total, before.stats.total + 1, '정답 보기도 푼 문제로 집계');
  const big = await page.textContent('#bigNote');
  assert.ok(/도|레|미/.test(big), '정답 계이름 표시: ' + big);
});

await check('자판 입력: KeyJ(레)·Space(도4)·Shift(#)가 피아노 교실과 같게 판정된다', async () => {
  // select에 포커스가 남아 있으면 음키가 무시되므로 풀어준다
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  // 레(62) 문제를 만들 때까지 생성 (r3라 3가지뿐)
  await page.evaluate(() => {
    for (let i = 0; i < 50; i++) { window.__listen.newQuestion(); if (window.__listen.state().q.notes[0] === 62) return; }
    throw new Error('레 문제가 안 나옴');
  });
  await page.keyboard.press('KeyJ'); // 오른손 레 = 62
  let st = await page.evaluate(() => window.__listen.state());
  assert.equal(st.q.solved, true, 'KeyJ=레 정답');
  await page.evaluate(() => {
    for (let i = 0; i < 50; i++) { window.__listen.newQuestion(); if (window.__listen.state().q.notes[0] === 60) return; }
    throw new Error('도 문제가 안 나옴');
  });
  await page.keyboard.press('Space'); // 왼손 자판 도4 = 60
  st = await page.evaluate(() => window.__listen.state());
  assert.equal(st.q.solved, true, 'Space=도4 정답');
  // 반음 포함 범위에서 Shift+자판 = ♯
  await page.selectOption('#rangeSel', 'rc');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.evaluate(() => {
    for (let i = 0; i < 200; i++) { window.__listen.newQuestion(); if (window.__listen.state().q.notes[0] === 61) return; }
    throw new Error('도# 문제가 안 나옴');
  });
  await page.waitForTimeout(60); // 같은 키 40ms 중복 방지 로직(의도된 동작)에 안 걸리게
  await page.keyboard.press('Shift+Space'); // 도4+1 = 도#(61)
  st = await page.evaluate(() => window.__listen.state());
  assert.equal(st.q.solved, true, 'Shift+Space=도# 정답');
});

await check('옥타브 무시: 켜면 다른 옥타브의 같은 계이름도 정답', async () => {
  await page.check('#octFree');
  await page.selectOption('#rangeSel', 'r5');
  const st = await page.evaluate(() => { window.__listen.newQuestion(); return window.__listen.state(); });
  const done = await page.evaluate(m => { window.__listen.answer(m); return window.__listen.state(); }, st.q.notes[0] + 12);
  assert.equal(done.q.solved, true, '한 옥타브 위도 정답');
  await page.uncheck('#octFree');
});

await check('화면 건반: 범위에 맞게 그려지고 클릭이 판정으로 이어진다', async () => {
  await page.selectOption('#modeSel', 'single');
  await page.selectOption('#rangeSel', 'r5');
  const st = await page.evaluate(() => { window.__listen.newQuestion(); return window.__listen.state(); });
  const keys = await page.evaluate(() => document.querySelectorAll('#keysWrap .wkey').length);
  assert.equal(keys, 8, '한 옥타브(도4~도5) 흰건반 8개: ' + keys);
  await page.dispatchEvent(`#keysWrap [data-midi="${st.q.notes[0]}"]`, 'pointerdown');
  const done = await page.evaluate(() => window.__listen.state());
  assert.equal(done.q.solved, true, '건반 클릭 정답');
});

await check('심각한 JS 오류가 없다', async () => {
  assert.deepEqual(errors, [], errors.join(' / '));
});

await browser.close();
server.close();
console.log(failures ? `\n${failures}개 실패` : '\n청음 교실 E2E 전체 통과');
process.exit(failures ? 1 : 0);
