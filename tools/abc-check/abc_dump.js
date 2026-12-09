// 사용법: node abc_dump.js 악보.abc 결과.json
// abcjs가 실제로 재생하는 음(시작 박, 길이 박, MIDI 음높이, 꾸밈음 표시)을 성부별로 JSON에 저장한다.
// midi_compare.py(원본 MIDI와 비교)와 clash.py(멜로디-반주 부딪침 검사)가 이 파일을 읽는다.
const ABCJS = require('abcjs'); const fs = require('fs');
const tune = ABCJS.parseOnly(fs.readFileSync(process.argv[2], 'utf8'))[0];
const flat = tune.setUpAudio({});
const out = flat.tracks.slice(0, 2).map(t => t.filter(e => e.cmd === 'note')
  .map(e => ({ s: e.start * 4, d: e.duration * 4, p: e.pitch, st: e.style || '' })));
fs.writeFileSync(process.argv[3], JSON.stringify(out));
