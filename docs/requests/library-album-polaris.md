# 요청서: 악보집 '🎹 앨범 받기'에 폴라리스 목록 보태기

- **보내는 곳:** 폴라리스 음악감독 세션 (대표님 사무실 PC)
- **받는 곳:** 뮤직랩 원장님 (앱 개발 세션)
- **날짜:** 2026-12-09
- **대표님 요청:** 폴라리스 곡도 악보집 '앨범 받기'로 받고 싶다.

> **처리됨 (2026-12-09):** 대표님이 음악감독에게 직접 넣으라고 하셔서, 음악감독이 아래 한 줄을 넣고 `tests/library-e2e.test.mjs`에 폴라리스 경우(하위 폴더 `ep11/`, 분류 '영화음악')를 보탰습니다. `library-e2e`·`library-core` 테스트 모두 통과. 아래 3-1(분류가 섞일 때 화면 문구)은 그대로 남아 있으니 원장님이 보실 때 참고해 주세요.

## 1. 한 줄 요청

`library.html`의 `ALBUM_SOURCES`에 아래 한 줄을 넣어 주세요.

```js
var ALBUM_SOURCES = [
  { url: 'scores/album.json', base: 'scores/' },
  { url: 'remixes/album.json', base: 'remixes/' },
  { url: 'polaris/album.json', base: 'polaris/' },   /* ← 추가: 폴라리스 VR 드라마 음악 (분류 '영화음악') */
  { url: 'classical/catalog.json', base: 'classical/', classical: true }
];
```

## 2. 데이터: `polaris/album.json` (음악감독이 관리, main에 있음)

형식은 `scores/album.json`과 같고, 분류만 `영화음악`입니다.

```json
{
  "album": "폴라리스",
  "category": "영화음악",
  "updated": "2026-12-09",
  "count": 5,
  "tracks": [
    {"no": 1, "id": "polaris-ep11-theme", "title": "폴라리스 · 주제곡", "file": "ep11/polaris-theme.abc"},
    {"no": 5, "id": "polaris-ep11-mir-light", "title": "폴라리스 · 미르의 빛 소리", "file": "ep11/mir-light.abc"}
  ]
}
```

- `file`은 `polaris/` 기준 경로라서 **하위 폴더가 들어 있습니다**(`ep11/…`). 지금 코드는 `t._base + t.file`로 가져오므로 그대로 `polaris/ep11/polaris-theme.abc`가 됩니다.
- `id`는 한 번 정하면 바꾸지 않습니다. 제목은 그 `.abc` 파일의 첫 `T:` 줄 그대로입니다.
- `category: '영화음악'`은 `LibraryCore.CATS`에 있어 `normCat()`을 그대로 통과합니다.

## 3. 확인해 주실 것

1. **분류가 섞일 때:** 지금 확인 화면 제목은 `albumCat = d.fresh[0]._cat`라서, 반딧불(기타)과 폴라리스(영화음악) 새 곡이 함께 나오면 "분류 「기타」"처럼 첫 곡의 분류만 보입니다. 저장은 곡마다 `t._cat`을 쓰므로 맞게 들어갑니다. 화면 문구만 "분류 「기타」 2곡 · 「영화음악」 5곡"처럼 나눠 보여 주시면 좋겠습니다(선택).
2. **이미 손으로 넣은 곡:** 대표님이 같은 5곡을 'ABC 불러오기'로 먼저 넣으셨을 수 있습니다. 제목이 같으므로 '이미 있음'으로 건너뛰어야 합니다(지금 `albumDiff`가 이렇게 동작함).
3. **테스트:** `tests/library-e2e.test.mjs`에 `polaris/album.json` 가짜 응답을 보태, 하위 폴더 경로(`polaris/ep11/…`)로 악보를 받아 `cat: '영화음악'`으로 저장되는지 확인해 주세요. 기존 테스트가 모두 통과해야 합니다.

## 4. 운영 규칙 (음악감독 쪽)

- 폴라리스 곡 목록을 고칠 때마다 `polaris/album.json`도 함께 고치고 PR로 main에 머지합니다.
- 곡을 고쳐도 제목이 같으면 '앨범 받기'로 다시 들어오지 않습니다. 그럴 때는 대표님께 악보집에서 옛 곡을 지운 뒤 '앨범 받기'를 누르시라고 안내합니다.
