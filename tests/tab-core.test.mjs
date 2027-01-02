// TabCore 유닛 테스트 — tab.html에서 엔진 스크립트를 추출해 Node에서 실행
// 실행: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const html = readFileSync(join(root, 'tab.html'), 'utf8');
const m = html.match(/<script id="tab-core">([\s\S]*?)<\/script>/);
assert.ok(m, 'tab.html 안에 <script id="tab-core"> 블록이 있어야 합니다');

const tmp = mkdtempSync(join(tmpdir(), 'tabcore-'));
writeFileSync(join(tmp, 'tab-core.cjs'), m[1]);
const TabCore = createRequire(import.meta.url)(join(tmp, 'tab-core.cjs'));

const PIANO_ABC = `X:1
T:학교종 (샘플)
M:4/4
L:1/8
Q:1/4=90
%%score {RH LH}
V:RH clef=treble
V:LH clef=bass
K:C
[V:RH] "C"G2 G2 A2 A2 | "C"G2 G2 E2 E2 | "C"G2 E2 G2 E2 | "G"D6 z2 |
[V:LH] C,4 E,4 | C,4 C,4 | E,4 E,4 | G,,6 z2 |
[V:RH] "C"G2 G2 A2 A2 | "C"G2 G2 E2 E2 | "G7"G2 E2 D2 E2 | "C"C6 z2 |
[V:LH] C,4 F,4 | C,4 C,4 | G,,4 G,,4 | C,6 z2 |
`;

// ---------- 조표 ----------
test('parseKey: 장조/단조 샵·플랫 개수', () => {
  assert.deepEqual(TabCore.parseKey('C').map, {});
  assert.deepEqual(TabCore.parseKey('G').map, { F: 1 });
  assert.deepEqual(TabCore.parseKey('D').map, { F: 1, C: 1 });
  assert.deepEqual(TabCore.parseKey('F').map, { B: -1 });
  assert.deepEqual(TabCore.parseKey('Bb').map, { B: -1, E: -1 });
  assert.deepEqual(TabCore.parseKey('Amin').map, {});
  assert.deepEqual(TabCore.parseKey('Em').map, { F: 1 });
  assert.deepEqual(TabCore.parseKey('Eminor ').map, { F: 1 });
  assert.deepEqual(TabCore.parseKey('Dmaj').map, { F: 1, C: 1 });
  assert.deepEqual(TabCore.parseKey('none').map, {});
});

// ---------- 파싱 ----------
test('parseABC: 헤더와 멀티보이스([V:RH] 프리픽스) 인식', () => {
  const song = TabCore.parseABC(PIANO_ABC);
  assert.equal(song.title, '학교종 (샘플)');
  assert.equal(song.meter, '4/4');
  assert.equal(song.unit, 1 / 8);
  assert.deepEqual(song.voiceOrder, ['RH', 'LH']);
});

test('parseABC: 음높이 — 중앙 C=60, 옥타브 기호', () => {
  const song = TabCore.parseABC('X:1\nK:C\nC c C, c\' B,, |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.deepEqual(notes.map(n => n.midis[0]), [60, 72, 48, 84, 47]);
});

test('parseABC: 조표 적용 + 마디 내 임시표 지속 + 마디선 리셋', () => {
  // K:D → F#, C#. 첫 마디에서 =F 이후 같은 마디의 F는 내추럴 유지, 다음 마디는 다시 F#
  const song = TabCore.parseABC('X:1\nK:D\nF =F F | F |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.deepEqual(notes.map(n => n.midis[0]), [66, 65, 65, 66]);
});

test('parseABC: 임시표는 같은 옥타브에만 적용', () => {
  const song = TabCore.parseABC('X:1\nK:C\n^F f |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.deepEqual(notes.map(n => n.midis[0]), [66, 77]); // f(높은 옥타브)는 영향 없음
});

test('parseABC: 길이 — 배수, 분수, 슬래시 축약', () => {
  const song = TabCore.parseABC('X:1\nL:1/8\nK:C\nC2 C C/2 C// C3/2 |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.deepEqual(notes.map(n => n.dur), [2, 1, 0.5, 0.25, 1.5]);
});

test('parseABC: 브로큰 리듬 > <', () => {
  const song = TabCore.parseABC('X:1\nL:1/8\nK:C\nC>D E<F |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.deepEqual(notes.map(n => n.dur), [1.5, 0.5, 0.5, 1.5]);
});

test('parseABC: 셋잇단 (3', () => {
  const song = TabCore.parseABC('X:1\nL:1/8\nK:C\n(3CDE F |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.deepEqual(notes.map(n => Math.round(n.dur * 3) / 3), [2 / 3, 2 / 3, 2 / 3, 1]);
});

test('parseABC: 화음 [CEG] — 음 정렬, 외부 길이 적용', () => {
  const song = TabCore.parseABC('X:1\nL:1/8\nK:C\n[GCE]2 |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.equal(notes.length, 1);
  assert.deepEqual(notes[0].midis, [60, 64, 67]);
  assert.equal(notes[0].dur, 2);
});

test('parseABC: 붙임줄 — 같은 음 병합', () => {
  const song = TabCore.parseABC('X:1\nL:1/8\nK:C\nC2- C2 D |');
  const notes = song.voices['1'].events.filter(e => e.type === 'note');
  assert.equal(notes.length, 2);
  assert.equal(notes[0].dur, 4);
});

test('parseABC: 쉼표·코드 심볼·장식 무시', () => {
  const song = TabCore.parseABC('X:1\nK:C\n"Am"C z2 !f!{ag}D |');
  const evs = song.voices['1'].events;
  const notes = evs.filter(e => e.type === 'note');
  assert.equal(notes[0].chordSym, 'Am');
  assert.equal(evs.filter(e => e.type === 'rest').length, 1);
  assert.equal(notes.length, 2);
});

test('parseABC: 마디 수 보존', () => {
  const song = TabCore.parseABC(PIANO_ABC);
  const bars = song.voices.RH.events.filter(e => e.type === 'bar').length;
  assert.equal(bars, 8); // 마지막 | 뒤 음표가 없으므로 8개 마디 경계
});

// ---------- 보이스 선택 ----------
test('pickVoice: RH 우선, 지정 시 해당 보이스', () => {
  const song = TabCore.parseABC(PIANO_ABC);
  assert.equal(TabCore.pickVoice(song, 'auto').id, 'RH');
  assert.equal(TabCore.pickVoice(song, 'LH').id, 'LH');
});

test('pickVoice: 이름 매칭 실패 시 평균 음높이 높은 보이스', () => {
  const abc = 'X:1\nK:C\nV:low\nC,, D,, |\nV:high\nc d |';
  const song = TabCore.parseABC(abc);
  assert.equal(TabCore.pickVoice(song, 'auto').id, 'high');
});

// ---------- 옥타브 보정 ----------
test('autoShift: 범위 안이면 0, 높으면 -12 배수', () => {
  assert.equal(TabCore.autoShift([50, 55, 60], 40, 76), 0);
  assert.equal(TabCore.autoShift([84, 86, 88], 40, 76), -12);
  assert.equal(TabCore.autoShift([95, 97, 100], 40, 76), -24);
  assert.equal(TabCore.autoShift([30, 32, 35], 40, 76), 12);
  assert.equal(TabCore.autoShift([20, 22, 25], 40, 76), 24);
});

// ---------- 프렛 배치 ----------
test('assignFrets: 모든 프렛이 0..maxFret, 화음은 줄 중복 없음', () => {
  const res = TabCore.convert(PIANO_ABC, { maxFret: 15 });
  assert.ok(res.ok);
  for (const ev of res.events) {
    if (ev.type !== 'note') continue;
    const strings = new Set();
    for (const f of ev.frets) {
      assert.ok(f, '프렛 배치 누락');
      assert.ok(f.fret >= 0 && f.fret <= 15, `프렛 범위 초과: ${f.fret}`);
      assert.ok(!strings.has(f.string), '한 줄에 두 음 배치');
      strings.add(f.string);
    }
  }
});

test('assignFrets: 화음 프렛 스팬 ≤ 4', () => {
  const res = TabCore.convert('X:1\nK:C\n[CEG] [FAc] |', {});
  assert.ok(res.ok);
  for (const ev of res.events) {
    if (ev.type !== 'note') continue;
    const fretted = ev.frets.filter(f => f.fret > 0).map(f => f.fret);
    if (fretted.length > 1) {
      const span = Math.max(...fretted) - Math.min(...fretted);
      assert.ok(span <= 4, `스팬 ${span} > 4`);
    }
  }
});

test('assignFrets: 음역 밖 음은 옥타브 이동 + 경고', () => {
  const res = TabCore.convert("X:1\nK:C\nc'''' |", { octaveShift: 0 });
  assert.ok(res.ok);
  assert.ok(res.warnings.some(w => /옥타브 이동/.test(w)));
  const note = res.events.find(e => e.type === 'note');
  assert.ok(note.frets[0].fret <= 15);
});

test('카포: 프렛은 카포 기준 상대값', () => {
  // E2(MIDI 40)는 카포 2에서 연주 불가 → 옥타브 위로 이동되어 배치됨
  const res = TabCore.convert('X:1\nK:C\nE,, |', { capo: 2, octaveShift: 0 });
  assert.ok(res.ok);
  const note = res.events.find(e => e.type === 'note');
  assert.ok(note.frets[0].fret >= 0);
});

test('카포(원조 유지): 짚는 코드 모양 안내 + 개방현(0) 설명', () => {
  const abc = 'X:1\nT:t\nM:4/4\nL:1/8\nK:Bm\n"Bm" B2 c2 d2 e2 | "F#m" f2 e2 d2 c2 | "G" B2 A2 G2 F2 | "A" A4 z4 |]';
  const res = TabCore.convert(abc, { arrange: 'keep', capo: 2, octaveShift: 'auto' });
  assert.ok(res.ok);
  // 사용 코드는 소리나는 코드(Bm 조), 짚는 모양은 카포만큼 낮은 모양(Am·Em·F·G)
  assert.ok(/■ 사용 코드:.*Bm.*F#m/.test(res.tab), '사용(소리) 코드는 Bm 조');
  assert.ok(/짚는 코드 모양\(카포 2프렛 기준\):.*Am.*Em/.test(res.tab), '짚는 모양은 카포 기준 2반음 낮은 모양');
  // 0=카포 개방현 안내 문구
  assert.ok(/프렛 번호는 카포\(2프렛\) 기준/.test(res.tab), '카포 기준 프렛 안내');
  assert.ok(/0은.*개방현/.test(res.tab), '0=카포 개방현 설명');
});

test('카포 없음: 짚는 코드 모양·카포 안내 문구 없음', () => {
  const abc = 'X:1\nT:t\nM:4/4\nL:1/8\nK:C\n"C" C2 E2 G2 c2 | "G" G2 B2 d2 g2 |]';
  const res = TabCore.convert(abc, { arrange: 'keep', capo: 0 });
  assert.ok(res.ok);
  assert.ok(!/짚는 코드 모양/.test(res.tab), '카포 없으면 짚는 모양 줄 없음');
  assert.ok(!/프렛 번호는 카포/.test(res.tab), '카포 없으면 카포 안내 없음');
});

// ---------- ASCII 렌더링 ----------
test('renderAscii: 6줄 시스템, 줄 길이 동일, 마디선 존재', () => {
  const res = TabCore.convert(PIANO_ABC, {});
  assert.ok(res.ok);
  const lines = res.tab.split('\n');
  const tabLines = lines.filter(l => /^[eBGDAE]\|/.test(l));
  assert.equal(tabLines.length % 6, 0);
  assert.ok(tabLines.length >= 6);
  for (let i = 0; i < tabLines.length; i += 6) {
    const sys = tabLines.slice(i, i + 6);
    const w = sys[0].length;
    for (const l of sys) {
      assert.equal(l.length, w, '시스템 내 줄 길이 불일치:\n' + sys.join('\n'));
      assert.ok(l.endsWith('|'));
    }
  }
  assert.deepEqual(tabLines.slice(0, 6).map(l => l[0]), ['e', 'B', 'G', 'D', 'A', 'E']);
});

test('renderAscii: 코드 심볼 행 표시', () => {
  const res = TabCore.convert(PIANO_ABC, {});
  assert.ok(/(^|\n)\s*C\s+/.test(res.tab), '코드 심볼 C가 타브 위에 표시되어야 함');
});

test('renderAscii: 타브 폭 제한으로 시스템 분리', () => {
  const narrow = TabCore.convert(PIANO_ABC, { width: 40 });
  const wide = TabCore.convert(PIANO_ABC, { width: 200 });
  const count = t => t.tab.split('\n').filter(l => /^e\|/.test(l)).length;
  assert.ok(count(narrow) > count(wide), '좁은 폭에서 더 많은 시스템이 생겨야 함');
});

// ---------- 전체 파이프라인 ----------
test('convert: 학교종 샘플 끝까지 변환 (음 개수 보존)', () => {
  const res = TabCore.convert(PIANO_ABC, {});
  assert.ok(res.ok);
  assert.equal(res.voiceUsed, 'RH');
  const notes = res.events.filter(e => e.type === 'note');
  assert.equal(notes.length, 26); // RH 멜로디 26음 (마디당 4·4·4·1 × 2)
  assert.ok(res.tab.includes('학교종'));
  assert.ok(res.tab.includes('EADGBE'));
});

test('convert: 단일 보이스(보이스 선언 없음) ABC도 동작', () => {
  const res = TabCore.convert('X:1\nT:간단\nM:3/4\nL:1/4\nK:G\nG A B | c B A | G3 |', {});
  assert.ok(res.ok);
  assert.equal(res.events.filter(e => e.type === 'note').length, 7);
});

test('convert: 빈 입력·음표 없는 입력은 경고와 함께 실패', () => {
  assert.equal(TabCore.convert('', {}).ok, false);
  const r = TabCore.convert('X:1\nK:C\n', {});
  assert.equal(r.ok, false);
  assert.ok(r.warnings.length > 0);
});

test('convert: 높은 피아노 멜로디 자동 옥타브 하향', () => {
  const res = TabCore.convert("X:1\nK:C\nc' d' e' f' g' a' b' c'' |", {});
  assert.ok(res.ok);
  assert.ok(res.shift < 0, `옥타브 하향 필요 (shift=${res.shift})`);
  for (const ev of res.events) {
    if (ev.type === 'note') assert.ok(ev.frets[0].fret <= 15);
  }
});

// ==================== 쿵짝 베이스 반주 ====================
test('parseChordRoot: 루트·5도·슬래시 베이스', () => {
  assert.deepEqual(TabCore.parseChordRoot('C'), { rootPc: 0, fifthPc: 7, bassPc: 0, thirdPc: 4 });
  assert.deepEqual(TabCore.parseChordRoot('G7'), { rootPc: 7, fifthPc: 2, bassPc: 7, thirdPc: 11 });
  assert.deepEqual(TabCore.parseChordRoot('Am'), { rootPc: 9, fifthPc: 4, bassPc: 9, thirdPc: 0 });
  assert.deepEqual(TabCore.parseChordRoot('F#m'), { rootPc: 6, fifthPc: 1, bassPc: 6, thirdPc: 9 });
  assert.deepEqual(TabCore.parseChordRoot('Bb'), { rootPc: 10, fifthPc: 5, bassPc: 10, thirdPc: 2 });
  assert.equal(TabCore.parseChordRoot('Cm7').thirdPc, 3);   // 단3도
  assert.equal(TabCore.parseChordRoot('Cmaj7').thirdPc, 4); // maj는 장3도
  assert.equal(TabCore.parseChordRoot('C/E').bassPc, 4);   // 슬래시 코드: 베이스 E
  assert.equal(TabCore.parseChordRoot('Ddim').fifthPc, 8); // 감5도
  assert.equal(TabCore.parseChordRoot(''), null);
  assert.equal(TabCore.parseChordRoot('N.C.'), null);
});

test('bassOnsets: 박자별 쿵짝 위치', () => {
  // 4/4, L=1/8 → measureLen 8, beatLen 2 : 1박 루트, 3박 5도
  assert.deepEqual(TabCore.bassOnsets(8, 2), [{ time: 0, degree: 'root' }, { time: 4, degree: 'fifth' }]);
  // 3/4 왈츠 → 첫 박 루트만
  assert.deepEqual(TabCore.bassOnsets(6, 2), [{ time: 0, degree: 'root' }]);
  // 2/4 → 두 박 모두
  assert.deepEqual(TabCore.bassOnsets(4, 2), [{ time: 0, degree: 'root' }, { time: 2, degree: 'fifth' }]);
});

test('arpOnsets: 매 박 루트→5도→3도→5도(풀코드 아르페지오)', () => {
  // 4/4, L=1/8 → measureLen 8, beatLen 2
  assert.deepEqual(TabCore.arpOnsets(8, 2), [
    { time: 0, degree: 'root' }, { time: 2, degree: 'fifth' }, { time: 4, degree: 'third' }, { time: 6, degree: 'fifth' }]);
  // 3/4 왈츠 → 루트·3도·5도
  assert.deepEqual(TabCore.arpOnsets(6, 2), [
    { time: 0, degree: 'root' }, { time: 2, degree: 'third' }, { time: 4, degree: 'fifth' }]);
});

test('convert+arp: 멜로디 유지 + 삼화음(루트·3도·5도)이 낮은 줄에 실린다', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\n"C"G2 G2 G2 G2 |', { bass: 'arp' });
  assert.ok(res.ok && res.bassApplied && res.bassMode === 'arp');
  const degs = new Set();
  let bassCount = 0;
  for (const ev of res.events) {
    if (ev.type === 'note' && ev.bass) { bassCount++; degs.add(ev.bass.degree); ev.frets.filter(f => f.string <= 2).length; }
  }
  assert.ok(bassCount >= 3, '삼화음 반주가 실제로 추가되어야 함');
  assert.ok(degs.has('root') && degs.has('third') && degs.has('fifth'), '루트·3도·5도가 모두 등장: ' + [...degs].join(','));
  // C코드의 3도 = E(pc 4)가 반주에 존재
  const hasE = res.events.some(ev => ev.type === 'note' && ev.bass && ev.bass.degree === 'third' && (ev.bass.pitchClass % 12) === 4);
  assert.ok(hasE, 'C코드 3도 = E(pc4)가 반주에 있어야 함');
});

test('convert+bass: 멜로디는 유지되고 낮은 줄에 베이스가 추가된다', () => {
  const plain = TabCore.convert(PIANO_ABC, {});
  const bass = TabCore.convert(PIANO_ABC, { bass: 'boomchick' });
  assert.ok(bass.ok && bass.bassApplied);
  // 멜로디 음(높은 줄, string>=3) 개수는 그대로 보존
  const melodyNotes = ev => ev.events.filter(e => e.type === 'note' && e.midis.length > 0).length;
  assert.equal(melodyNotes(bass), melodyNotes(plain));
  // 베이스는 낮은 세 줄(E·A·D = string 0,1,2)에만
  let bassCount = 0;
  for (const ev of bass.events) {
    if (ev.type !== 'note') continue;
    const melodyStrings = ev.midis.length; // 참고용
    for (const f of ev.frets) {
      assert.ok(f.fret >= 0 && f.fret <= 15);
    }
    if (ev.bass) {
      bassCount++;
      const bassFrets = ev.frets.filter(f => f.string <= 2);
      assert.ok(bassFrets.length >= 1, '베이스가 낮은 줄에 배치되어야 함');
    }
    if (ev.isBassOnly) {
      assert.equal(ev.midis.length, 0, '베이스 전용 이벤트는 멜로디 음이 없어야 함');
      assert.ok(ev.frets.every(f => f.string <= 2), '베이스 전용은 낮은 줄에만');
    }
  }
  assert.ok(bassCount > 0, '베이스 음이 실제로 추가되어야 함');
});

test('convert+bass: C코드 1박=루트C, 3박=5도G (알터네이팅 베이스)', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\n"C"G2 G2 G2 G2 |', { bass: 'boomchick' });
  assert.ok(res.bassApplied);
  const noteEvents = res.events.filter(e => e.type === 'note');
  // 1박(첫 이벤트): 루트 C(pitchClass 0)
  assert.equal(noteEvents[0].bass.pitchClass % 12, 0);
  // 3박에 5도 G(pitchClass 7)가 존재
  assert.ok(noteEvents.some(e => e.bass && e.bass.pitchClass % 12 === 7), '3박 5도 G');
  // 실제 프렛: 어떤 베이스 음이든 낮은 줄에서 해당 음정을 낸다
  const TUNING = TabCore.TUNING;
  for (const e of noteEvents) {
    if (!e.bass) continue;
    const bf = e.frets.filter(f => f.string <= 2);
    assert.ok(bf.some(f => (TUNING[f.string] + f.fret) % 12 === e.bass.pitchClass % 12),
      '베이스 프렛이 지정한 음정을 내야 함');
  }
});

test('convert+bass: 긴 음표 아래에서도 3박 베이스가 들어간다(분할)', () => {
  // 온음표 멜로디 한 개 + C코드 → 1박 루트(겹침) + 3박 5도(분할된 베이스 전용)
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\n"C"C8 |', { bass: 'boomchick' });
  assert.ok(res.bassApplied);
  const bassOnly = res.events.filter(e => e.isBassOnly);
  assert.equal(bassOnly.length, 1, '3박에 베이스 전용 이벤트 1개');
  assert.equal(bassOnly[0].bass.pitchClass % 12, 7, '5도 G');
});

test('convert+bass: 코드 심볼이 없으면 자동 코드로 베이스 생성(경고 없음)', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\nG2 G2 A2 A2 |', { bass: 'boomchick' });
  assert.ok(res.ok);
  assert.ok(res.bassApplied, '자동 코드 덕분에 베이스가 적용됨');
  assert.ok(res.autoChordApplied);
  assert.ok(!res.warnings.some(w => /코드 심볼/.test(w)), '더 이상 코드 없음 경고를 내지 않음');
});

test('convert+bass: 슬래시 코드는 지정된 베이스 음을 사용', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\n"C/E"G2 G2 G2 G2 |', { bass: 'boomchick' });
  const first = res.events.find(e => e.type === 'note' && e.bass);
  assert.equal(first.bass.pitchClass % 12, 4, 'C/E → 베이스 E(pitchClass 4)');
});

test('renderAscii+bass: 낮은 줄(E·A·D)에 숫자가 나타난다', () => {
  const res = TabCore.convert(PIANO_ABC, { bass: 'boomchick' });
  const lines = res.tab.split('\n');
  const eRows = lines.filter(l => /^E\|/.test(l));
  const aRows = lines.filter(l => /^A\|/.test(l));
  const hasBassDigit = [...eRows, ...aRows].some(l => /\d/.test(l.slice(2)));
  assert.ok(hasBassDigit, '낮은 줄에 베이스 프렛 숫자가 표시되어야 함');
});

// ==================== 자동 코드 삽입 ====================
test('parseKey: 으뜸음 pc·장단조·플랫여부', () => {
  assert.deepEqual([TabCore.parseKey('C').tonicPc, TabCore.parseKey('C').minor], [0, false]);
  assert.deepEqual([TabCore.parseKey('G').tonicPc, TabCore.parseKey('G').minor], [7, false]);
  assert.deepEqual([TabCore.parseKey('Am').tonicPc, TabCore.parseKey('Am').minor], [9, true]);
  assert.deepEqual([TabCore.parseKey('Bb').tonicPc, TabCore.parseKey('Bb').useFlats], [10, true]);
  assert.equal(TabCore.parseKey('F#m').tonicPc, 6);
});

test('pcToName: 샤프/플랫 표기', () => {
  assert.equal(TabCore.pcToName(0, false), 'C');
  assert.equal(TabCore.pcToName(1, false), 'C#');
  assert.equal(TabCore.pcToName(1, true), 'Db');
  assert.equal(TabCore.pcToName(10, true), 'Bb');
});

test('diatonicCandidates: C장조의 무난한 코드 후보', () => {
  const c = TabCore.diatonicCandidates(0, false);
  const roots = c.map(x => x.rootPc).sort((a, b) => a - b);
  assert.deepEqual(roots, [0, 2, 5, 7, 9]); // C, Dm, F, G, Am
  const cChord = c.find(x => x.rootPc === 0);
  assert.deepEqual(cChord.tones.sort((a, b) => a - b), [0, 4, 7]); // C E G
});

test('diatonicCandidates: A단조는 V를 장3화음으로', () => {
  const a = TabCore.diatonicCandidates(9, true);
  const V = a.find(x => x.rootPc === 4); // E
  assert.ok(V, 'E(V) 후보 존재');
  assert.equal(V.quality, 'maj'); // 화성단조 도미넌트
});

test('autoChords: 코드 없는 멜로디에 조성 기반 코드 부여, 첫 마디는 으뜸', () => {
  const song = TabCore.parseABC('X:1\nM:4/4\nL:1/8\nK:C\nC2 E2 G2 E2 | G2 B2 d2 B2 | C2 E2 G2 c2 |');
  const events = song.voices['1'].events.map(e =>
    e.type === 'note' ? { type: 'note', midis: e.midis.slice(), dur: e.dur, chordSym: e.chordSym, tie: e.tie }
                      : { type: e.type, dur: e.dur, sym: e.sym });
  const out = TabCore.autoChords(events, song.key);
  assert.equal(out.symbols.length, 3);          // 3마디
  assert.equal(out.symbols[0], 'C');            // C-E-G → C
  assert.equal(out.symbols[1], 'G');            // G-B-D → G(도미넌트)
  // 첫 음에 chordSym이 실제로 부여됨
  const firstNote = events.find(e => e.type === 'note');
  assert.equal(firstNote.chordSym, 'C');
});

test('convert+bass: 코드 없으면 자동 코드 삽입 후 베이스 생성', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\nG2 G2 A2 A2 | G2 G2 E2 E2 | C6 z2 |', { bass: 'boomchick' });
  assert.ok(res.ok && res.bassApplied);
  assert.ok(res.autoChordApplied, '자동 코드가 적용되어야 함');
  assert.equal(res.autoChords.length, 3);
  // 베이스가 실제로 낮은 줄에 배치됨
  const bassNotes = res.events.filter(e => e.type === 'note' && e.bass);
  assert.ok(bassNotes.length > 0);
  for (const e of bassNotes) assert.ok(e.frets.some(f => f.string <= 2));
  // 자동 코드 심볼이 타브 헤더에 표시됨(자동 추정 표기)
  assert.ok(res.tab.includes('자동 추정'));
});

test('convert+bass: 코드가 이미 있으면 자동 코드로 덮어쓰지 않음', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\n"F"G2 G2 A2 A2 |', { bass: 'boomchick' });
  assert.ok(res.bassApplied);
  assert.ok(!res.autoChordApplied, '기존 코드가 있으면 자동 코드 미적용');
  // 첫 박 베이스는 F(pitchClass 5)
  const first = res.events.find(e => e.type === 'note' && e.bass);
  assert.equal(first.bass.pitchClass % 12, 5);
});

test('convert+bass: 자동 코드 + A단조 멜로디도 정상 동작', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:Am\nA2 c2 e2 c2 | E2 ^G2 B2 e2 | A6 z2 |', { bass: 'boomchick' });
  assert.ok(res.ok && res.autoChordApplied);
  assert.equal(res.autoChords[0], 'Am'); // 첫 마디 A-C-E → Am
  for (const e of res.events) if (e.type === 'note') for (const f of e.frets) assert.ok(f.fret >= 0 && f.fret <= 15);
});

/* ===================== §2 자동 편곡(조옮김) + §5.3 코드 이동 ===================== */
test('transposeChordSym: 루트만 이동하고 품질(7·m 등)은 유지', () => {
  assert.equal(TabCore.transposeChordSym('C', 2, false), 'D');
  assert.equal(TabCore.transposeChordSym('Am', 3, false), 'Cm');
  assert.equal(TabCore.transposeChordSym('G7', 5, false), 'C7');
  assert.equal(TabCore.transposeChordSym('Fmaj7', 2, false), 'Gmaj7');
  assert.equal(TabCore.transposeChordSym('C', 0, false), 'C'); // 이동 0이면 그대로
});

test('transposeChordSym: 슬래시 베이스도 함께 이동', () => {
  assert.equal(TabCore.transposeChordSym('D/F#', 2, false), 'E/G#');
  assert.equal(TabCore.transposeChordSym('C/E', 5, false), 'F/A');
});

test('transposeChordSym: useFlats면 플랫 표기로 이동', () => {
  assert.equal(TabCore.transposeChordSym('C', 1, true), 'Db');
  assert.equal(TabCore.transposeChordSym('C', 1, false), 'C#');
});

test('scoreShift: 로우 포지션(55~69)에 들어오는 이동을 최고로 평가', () => {
  const key = TabCore.parseKey('C');
  const high = [79, 81, 83]; // 너무 높음
  const good = TabCore.scoreShift(-24, high, key, 15); // -2옥타브 → 55,57,59
  const bad = TabCore.scoreShift(0, high, key, 15);
  assert.ok(good > bad, '창 안에 들어오는 이동 점수가 더 높아야 함');
});

test('chooseShift: 높은 멜로디를 연주 가능한 창으로 끌어내림', () => {
  const key = TabCore.parseKey('C');
  const midis = [79, 81, 83, 84]; // G5~C6, 표준 기타로는 높음
  const sh = TabCore.chooseShift(midis, key, 15);
  const lo = Math.min(...midis) + sh, hi = Math.max(...midis) + sh;
  assert.ok(lo >= 55 && hi <= 71, `창 안: lo=${lo} hi=${hi}`);
});

test('convert(arrange=auto): 리포트에 조옮김·카포 정보와 이동된 코드 표기', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:Eb\n"Eb"e2 e2 f2 g2 | "Bb"b2 a2 g2 f2 |', { arrange: 'auto' });
  assert.ok(res.ok);
  assert.equal(res.arrange, true);
  assert.ok(res.report, '리포트 객체 존재');
  assert.equal(res.report.fromKey, 'Eb');
  assert.ok(res.tab.includes('조옮김'), '헤더에 조옮김 표기');
  assert.ok(res.tab.includes('카포'), '헤더에 카포 표기');
  // 프렛은 카포 없이(개방 튜닝) 배치되므로 0~maxFret 범위
  for (const e of res.events) if (e.type === 'note') for (const f of e.frets) assert.ok(f && f.fret >= 0 && f.fret <= 15);
});

test('convert(arrange=off): 조를 바꾸지 않고 코드도 그대로(원조 유지)', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/8\nK:C\n"C"G2 G2 A2 A2 | "G7"G2 E2 D2 E2 |', { arrange: 'off' });
  assert.ok(res.ok);
  assert.ok(!res.arrange, 'arrange=off는 편곡 안 함');
  // 코드 심볼이 원본 그대로 유지
  const syms = res.events.filter(e => e.type === 'note' && e.chordSym).map(e => e.chordSym);
  assert.ok(syms.includes('C') && syms.includes('G7'), '코드가 이동 없이 유지');
});

test('validateAndFix: 줄 충돌 시 해당 자리 베이스를 자동 생략', () => {
  // 멜로디와 베이스가 같은 줄을 쓰도록 강제된 상황을 검증 함수에 직접 투입
  const events = [{
    type: 'note', frets: [
      { string: 5, fret: 3 },            // 멜로디(1번줄)
      { string: 5, fret: 0, isBass: true } // 베이스도 1번줄 → 충돌
    ], bass: { pitchClass: 4 }
  }];
  const r = TabCore.validateAndFix(events);
  assert.equal(r.fixed, 1);
  assert.equal(events[0].bass, null, '충돌 베이스는 제거');
  assert.ok(!events[0].frets.some(f => f.isBass), '베이스 프렛 제거');
});

// ---------- 작곡 세션 점검 반영 (2027-01): 주석 글자·옥타브 유지·모든 성부 ----------
test('parseABC: "^rit." "_설명" 같은 주석 글자는 코드로 읽지 않는다', () => {
  const song = TabCore.parseABC('X:1\nM:4/4\nL:1/4\nK:C\n"C"c d "^rit."e "_글자"f | "G"g2 "Am"a2 |]');
  const syms = [];
  song.voices['1'].events.forEach(e => { if (e.type === 'note' && e.chordSym) syms.push(e.chordSym); });
  assert.deepEqual(syms, ['C', 'G', 'Am']);
});

test('convert: 사용 코드에 주석 글자가 섞이지 않는다', () => {
  const res = TabCore.convert('X:1\nM:4/4\nL:1/4\nK:C\n"C"c d "^rit."e "_글자"f | "G"g2 "Am"a2 |]',
    { arrange: 'off', octaveShift: '0', bass: 'off' });
  assert.ok(res.ok);
  assert.deepEqual(res.report.usedChords, ['C', 'G', 'Am']);
});

test('chooseShift: 9프렛 이내로 연주 가능한 곡을 같은 조의 옥타브로 옮기지 않는다', () => {
  const key = TabCore.parseKey('Am');
  const inRange = [69, 71, 72, 69, 67, 64, 69, 72];   // E4~C5 — 전부 9프렛 이내
  const sh = TabCore.chooseShift(inRange, key, 15);
  assert.ok(!(sh !== 0 && sh % 12 === 0), '순수 옥타브 이동 금지: ' + sh);
  const tooHigh = [84, 86, 88, 91, 93];               // C6~A6 — 기타 저포지션 불가
  const sh2 = TabCore.chooseShift(tooHigh, TabCore.parseKey('C'), 15);
  assert.ok(sh2 <= -12, '음역 밖 피아노 곡은 여전히 내린다: ' + sh2);
});

test('자동 편곡: 이미 기타 음역(A4~C5)으로 적은 멜로디는 같은 조 옥타브로 내리지 않는다', () => {
  const res = TabCore.convert(
    'X:1\nM:4/4\nL:1/8\nK:Am\n"Am"a2 b2 c\'2 a2 | "F"a2 g2 e2 a2 | "G"b2 a2 g2 e2 | "Am"a8 |]',
    { arrange: 'auto', bass: 'off' });
  assert.ok(res.ok);
  assert.ok(!(res.shift !== 0 && res.shift % 12 === 0), '같은 조 옥타브 이동 없음: ' + res.shift);
});

test('폴라리스 기타 편곡: 원조 유지 + 옥타브 0 + 모든 성부 = 편곡 그대로 변환', () => {
  // 멜로디에 12프렛 하모닉스(A5=81)가 있어 자동 편곡은 여전히 낮출 수 있다 —
  // 미리 편곡된 악보의 정답 경로는 원조 유지 + 모든 성부.
  const abc = readFileSync(join(root, 'polaris/guitar/polaris-theme-guitar.abc'), 'utf8');
  const res = TabCore.convert(abc, { voice: 'all', arrange: 'off', octaveShift: '0', bass: 'off' });
  assert.ok(res.ok);
  assert.equal(res.shift, 0);
  assert.equal(res.mergedVoices, true);
  assert.ok(!res.bassApplied);
});

test('convert(voice=all): 다중 성부를 버리지 않고 한 타브로 합친다 — 베이스 반주는 덧입히지 않음', () => {
  const res = TabCore.convert(PIANO_ABC, { voice: 'all', arrange: 'off', octaveShift: '0', bass: 'boomchick' });
  assert.ok(res.ok);
  assert.equal(res.mergedVoices, true);
  assert.equal(res.voiceUsed, '(모든 성부)');
  assert.ok(!res.bassApplied, '모든 성부 모드에서는 자동 베이스 반주 없음');
  const firstNote = res.events.find(e => e.type === 'note');
  assert.ok(firstNote.midis.includes(67) && firstNote.midis.includes(48),
    'RH G4(67)+LH C3(48)가 한 화음: ' + JSON.stringify(firstNote.midis));
  const bars = res.events.filter(e => e.type === 'bar').length;
  assert.ok(bars >= 8, '마디선 유지: ' + bars);
});

test('mergeVoices: 폴라리스 3성부가 전부 들어가고 전체 길이가 보존된다', () => {
  const abc = readFileSync(join(root, 'polaris/guitar/polaris-theme-guitar.abc'), 'utf8');
  const song = TabCore.parseABC(abc);
  const merged = TabCore.mergeVoices(song);
  const lenOf = evs => evs.reduce((a, e) => a + (e.dur || 0), 0);
  const mLen = lenOf(merged.events);
  const v1Len = lenOf(song.voices[song.voiceOrder[0]].events);
  assert.ok(Math.abs(mLen - v1Len) < 1e-3, '길이 보존: ' + mLen + ' vs ' + v1Len);
  // 베이스 성부(V:3)의 저음이 합쳐진 이벤트에 존재
  const hasLow = merged.events.some(e => e.type === 'note' && e.midis.some(m2 => m2 < 52));
  assert.ok(hasLow, 'V:3 베이스 음이 포함됨');
});
