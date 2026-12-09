# abc-check — 악보(.abc) 검증 도구

작곡 세션이 곡을 커밋하기 전에 쓰는 검증 도구입니다(`CLAUDE.md`의 '검증' 절차). abcjs 6.5.2(뮤직랩과 같은 버전)로 확인합니다.

## 설치 (한 번만)

```
cd tools/abc-check
npm install                      # abcjs 6.5.2 (+ 선택: playwright)
npx playwright install chromium  # practice_check.js를 쓸 때만
pip install mido                 # midi_compare.py를 쓸 때만
```

Windows에서 Node.js, Python, Git이 없으면 먼저 설치합니다: `winget install OpenJS.NodeJS.LTS Python.Python.3.12 Git.Git`

## 도구

| 파일 | 하는 일 | 예 |
|---|---|---|
| `check_voices.py` | 성부별로 마디마다 음길이 합이 박자와 같은지, 두 성부의 마디 수가 같은지 확인. 단위는 L 기준(4/4·L:1/16이면 16, 3/4·L:1/8이면 6). 인라인 `[M:]`는 L:1/16으로 가정 | `python check_voices.py 곡.abc 16 32` |
| `abc_check.js` | abcjs 경고 수, 템포, 전체 길이(초), 두 손이 같은 시점에 끝나는지 | `node abc_check.js 곡.abc` |
| `abc_dump.js` | abcjs가 실제로 재생하는 음 목록을 JSON으로 저장 | `node abc_dump.js 곡.abc 곡.json` |
| `midi_compare.py` | 위 JSON과 원본 MIDI를 (시작 박, 음높이, 길이)로 비교. 클래식 '원곡' 검증용 | `python midi_compare.py 곡.json 원본.mid` |
| `clash.py` | 왼손 음이 날 때 멜로디와 단2도·장7도로 부딪치거나 겹치는 곳 찾기. 리드시트·반주 점검용 | `python clash.py 곡.json` |
| `practice_check.js` | 피아노 교실(`practice.html`)이 읽은 두 손 길이가 같은지 | `node practice_check.js 곡.abc` |

## 결과 읽는 법

- `check_voices.py`: 마지막 줄이 `OK`여야 합니다. `MISMATCH`면 어느 성부 몇 마디가 틀렸는지 나옵니다.
- `abc_check.js`: `경고 0건`과 `(두 손 같음)`이어야 합니다.
- `midi_compare.py`: '원곡'이면 `abc에만`, `midi에만`이 비어야 합니다(꾸밈음 차이만 허용).
- `clash.py`: 0건이 가장 좋고, 남은 것은 멜로디의 경과음(약박에서 지나가는 음)인지 확인합니다.
- `practice_check.js`: `(같음)`이어야 피아노 교실에서 두 손이 맞습니다.
