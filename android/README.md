# 안드로이드 앱

저장소 루트의 웹 페이지를 WebView로 보여 주는 앱입니다. 빌드할 때 루트의 `index.html`, `rules.js`, `worker.js`, `rapfi.js`, `rapfi.wasm`을 APK에 담으므로, 웹에서 고친 내용은 다시 빌드하면 앱에도 들어갑니다. 인터넷 권한이 없고 분석은 모두 휴대폰 안에서 합니다.

- Android 8.0 이상, Android System WebView 123 이상
- 앱에서만 쓰는 화면과 동작은 `index.html`의 `.app` 스타일과 `if (app)` 코드에 있습니다.
- 끝낸 대국(전적)은 앱의 localStorage `omok-games`에 최근 1000판까지 저장합니다. 앱을 지우면 함께 지워집니다.
- 진동, 공유, 클립보드, 뒤로 가기는 `MainActivity.kt`가 `window.OmokApp`으로 연결합니다.

## 빌드

JDK 17 이상과 Android SDK(platform 37)가 필요합니다. Android Studio에서 이 폴더를 열거나 다음을 실행합니다.

```sh
./gradlew assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease   # app/build/outputs/apk/release/
```

배포용 APK에 서명하려면 이 폴더에 `keystore.properties`를 둡니다. 서명 키와 이 파일은 저장소에 올리지 않습니다. 이미 설치한 앱을 업데이트하려면 항상 같은 키로 서명하고 `versionCode`를 올려야 합니다.

```properties
storeFile=omok-release.jks
storePassword=...
keyAlias=omok
keyPassword=...
```
