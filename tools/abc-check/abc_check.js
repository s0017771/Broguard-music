// 사용법: node abc_check.js 악보.abc [악보2.abc ...]
// abcjs 6.5.2로 (1) 파싱 경고 수, (2) 템포·전체 길이(초), (3) 성부(트랙)마다 마지막 음이 끝나는 시점을 보여 준다.
// 오른손(트랙 0)과 왼손(트랙 1)이 같은 시점에 끝나야 한다. 트랙 2 이상은 코드 반주(코드 기호)다.
const ABCJS = require('abcjs'); const fs = require('fs'); const path = require('path');
for (const f of process.argv.slice(2)) {
  const tune = ABCJS.parseOnly(fs.readFileSync(f, 'utf8'))[0];
  const w = tune.warnings || [];
  const flat = tune.setUpAudio({});
  const ends = flat.tracks.map(t => t.filter(e => e.cmd === 'note').reduce((m, e) => Math.max(m, e.start + e.duration), 0));
  const secs = flat.totalDuration * 4 * 60 / flat.tempo;   // [Q:]로 템포가 바뀌는 곡은 대략값
  console.log(`${path.basename(f)}: 경고 ${w.length}건 · ♩=${flat.tempo} · 약 ${Math.round(secs)}초 · 끝나는 시점(온음표 단위) ` +
    ends.slice(0, 2).map(x => x.toFixed(4)).join(' / ') + (Math.abs(ends[0] - ends[1]) < 1e-6 ? ' (두 손 같음)' : ' ← 두 손이 다름'));
  w.slice(0, 8).forEach(x => console.log('   -', String(x).replace(/<[^>]+>/g, '').slice(0, 140)));
}
