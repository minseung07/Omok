# 오목 복기

렌주 룰로 AI와 오목을 두고, 끝나면 바로 복기하는 웹 페이지입니다. 엔진이 브라우저 안에서 돌아가므로 분석 서버가 필요 없습니다.

## 기능

- **대국:** 흑백과 5단계 AI, 무르기, 힌트, 금수 자리 표시
- **복기:** 수마다 승률과 등급(탁월수, 유일수, 최선, 실수, 블런더, 놓친 승리 등), 블루스팟, 추천 수순, 양쪽 정확도
- **직접 두기:** 복기 중 아무 장면에서나 돌을 놓아 다른 수순 시험
- **이겨 보기:** 확정 승이 있는 장면에서 AI의 방어를 상대로 직접 이겨 보기
- **기보 입력:** `H8 I9 I7 …` 형식 붙여넣기

## 실행

빌드 과정 없이 정적 파일 서버로 열면 됩니다. 파일을 직접 더블클릭하면 엔진을 불러오지 못합니다.

```sh
python3 -m http.server 8000
```

그다음 http://localhost:8000 을 엽니다. 처음 한 번 약 22MB의 엔진을 내려받습니다. 루트에 `index.html`이 있어 GitHub Pages 같은 정적 호스팅에도 그대로 올릴 수 있습니다.

## 안드로이드 앱

같은 화면을 휴대폰에 맞게 다듬은 앱이 `android/`에 있습니다. 엔진까지 담겨 있어 인터넷 없이 동작합니다. 빌드 방법은 [android/README.md](android/README.md)에 있습니다.

## 파일

| 파일 | 내용 |
|---|---|
| `index.html` | 화면과 대국, 복기 흐름 |
| `rules.js` | 렌주 룰, 금수 판정, 수 등급, AI 단계 |
| `worker.js` | 엔진을 별도 스레드에서 실행 |
| `rapfi.js`, `rapfi.wasm` | 렌주 신경망을 담은 Rapfi 엔진 |
| `engine/` | 엔진을 다시 빌드하는 방법과 변경 내용 |
| `android/` | 안드로이드 앱 |
| `tests/forbidden.js` | 금수 판정을 엔진과 비교하는 검사 (`node tests/forbidden.js`) |

등급을 바꾸려면 `rules.js`의 `grade`를, AI 단계를 바꾸려면 같은 파일의 `LEVELS`와 `choose`를 고치면 됩니다.

## 알려진 한계

- 등급 경계값과 정확도 계산은 초안입니다.
- 대국과 기보는 이 브라우저에만 저장되고, 공유 링크는 아직 없습니다.

## 라이선스

GPL v3입니다([LICENSE](LICENSE)). 엔진은 [Rapfi](https://github.com/dhbloo/rapfi)(GPL v3), 신경망은 [rapfi-networks](https://github.com/dhbloo/rapfi-networks)(CC0)입니다.
