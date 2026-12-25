# 엔진 빌드 방법

루트의 `rapfi.js`와 `rapfi.wasm`은 아래 소스로 만들었습니다. 엔진의 C++ 소스는 고치지 않았고, 링크 옵션과 함께 담는 신경망 목록만 바꿨습니다.

| 구성 | 출처 | 커밋 | 라이선스 |
|---|---|---|---|
| 엔진 | [dhbloo/rapfi](https://github.com/dhbloo/rapfi) | `7149249201eb1f65a834bc900f22ee202127c346` | GPL v3 |
| 신경망 | [dhbloo/rapfi-networks](https://github.com/dhbloo/rapfi-networks) | `7eeb19b55219a48138756293f92211a1539bab4d` | CC0 |

도구는 emscripten 4.0.9와 binaryen version_123을 썼습니다. binaryen 경로는 `EM_BINARYEN_ROOT`로 지정합니다.

## 1. 소스 받기와 변경 적용

이 저장소의 `engine` 폴더 경로를 `OMOK_ENGINE`에 넣고 실행합니다.

```sh
git clone https://github.com/dhbloo/rapfi && cd rapfi
git checkout 7149249201eb1f65a834bc900f22ee202127c346
git submodule update --init Networks
git -C Networks checkout 7eeb19b55219a48138756293f92211a1539bab4d

git apply "$OMOK_ENGINE/rapfi.patch"
git -C Networks apply "$OMOK_ENGINE/networks.patch"
cp "$OMOK_ENGINE/renju-web.toml" Networks/config-example/
```

- `rapfi.patch`: 신경망을 별도 파일이 아니라 `rapfi.wasm` 안에 담도록 링크 옵션을 바꿉니다.
- `networks.patch`: 렌주에 필요한 신경망만 남깁니다.
- `renju-web.toml`: `gomocalc-mix9svq.toml`에서 자유룰과 스탠더드 항목을 뺀 설정입니다.

## 2. 빌드

```sh
emcmake cmake -S Rapfi -B build -DCMAKE_BUILD_TYPE=Release \
  -DNO_COMMAND_MODULES=ON -DNO_MULTI_THREADING=ON \
  -DUSE_WASM_SIMD=ON -DUSE_WASM_SIMD_RELAXED=OFF \
  -DUSE_SSE=OFF -DUSE_AVX2=OFF -DUSE_AVX512=OFF -DUSE_BMI2=OFF -DUSE_VNNI=OFF
cmake --build build
```

나온 `rapfi-single-simd128.js`와 `rapfi-single-simd128.wasm`을 `rapfi.js`, `rapfi.wasm`으로 이름을 바꿔 저장소 루트에 둡니다. `rapfi.wasm`의 크기가 달라지면 `index.html`의 `getEngine` 안에 있는 `total` 값도 새 크기로 바꿔야 합니다.
