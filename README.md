# PCR 시뮬레이션

중합효소 연쇄 반응(PCR)의 **가열 → 변성 → 냉각 후 결합 → 신장** 과정을, 직접 정한 4~8bp 염기서열로 3사이클 동안 단계별로 살펴보는 웹 시뮬레이션입니다.

**바로 쓰기:** https://hydrangea111.github.io/pcr-simulation/

## 기능
- 소개 · 재료 · 서열 입력 · 시뮬레이션 · 결과 순서로 진행
- 염기 단위로 가닥이 분리되고, 프라이머가 붙고, 새 가닥이 합성되는 모습을 애니메이션으로 표시 (수소 결합은 점선)
- 결과 화면에서 사이클 수(n)에 따른 전체 DNA(2ⁿ)와 표적 DNA(2ⁿ − 2n) 증폭 곡선 확인
- 밝게/어둡게 전환, 모바일 대응. 입력한 내용은 브라우저 밖으로 나가지 않습니다.

## 개발
```
npm install
npm run build   # src/app.jsx → assets/app.js, Tailwind → assets/style.css, index.html 생성
```
React 18 + Tailwind CSS 3 + esbuild. 빌드 결과(`index.html`, `assets/`)를 저장소에 함께 올려 GitHub Pages로 서비스합니다.
소스는 `src/app.jsx`, `src/input.css`, `index.src.html`입니다.

## 출처
본문 설명의 출처(고급생명과학 2022 개정, 화학백과, 충북과학고등학교 수업 자료)는 화면에 표시돼 있습니다.

## 라이선스
MIT
