# 🎸 폴라리스 주제곡 — 기타 핑거스타일

대표님이 폴라리스 주제곡을 기타로 익히시려고 부탁하신 편곡입니다(2027-01, 클라우드 작곡 세션). 드라마 음악 큐와는 따로인 연습용 악보라서 큐 목록(`ep11/cues.json`)에는 넣지 않았습니다.

| 파일 | 내용 |
|---|---|
| [`polaris-theme-guitar-tab.txt`](polaris-theme-guitar-tab.txt) | **정본 타브.** 카포 5, Em 모양, 멜로디와 베이스를 함께 치는 핑거스타일. 읽는 법·코드 모양·연습 순서 포함 |
| [`polaris-theme-guitar.abc`](polaris-theme-guitar.abc) | 같은 편곡을 듣기 위한 ABC(카포를 낀 실제 소리, Am). 성부 1 멜로디, 2 채움음, 3 베이스. 나일론 기타 음색(`%%MIDI program 24`) |
| `src/` | 타브와 ABC를 한 곳에서 만드는 파이썬 코드. 운지는 `arrange.py`에 줄·프렛으로 적혀 있다 |

- 원곡: `ep11/polaris-theme-flowing-night-complete.abc`(주제곡 완주판) = 반딧불 앨범 28번 「흐르는 밤」.
- 멜로디는 완주판 오른손을 한 옥타브 낮춘 것과 같다(40마디 중 34마디). 다른 마디: 잔물결 14–16·18–19(16분음표 장식을 주제의 리듬으로 줄임), 40(마지막을 12프렛 하모닉스로).
- 고치려면 `src/arrange.py`를 고친 뒤 `cd polaris/guitar/src && python3 make_tab.py && python3 to_abc.py ../polaris-theme-guitar.abc && mv tab.txt ../polaris-theme-guitar-tab.txt`.
  `arrange.py`의 `check_playable()`은 같은 줄을 동시에 두 번 치는 곳과, 누르는 손가락이 4프렛 넘게 벌어지는 곳을 찾는다.
