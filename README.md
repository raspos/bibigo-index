# 비비고지수

현재 화면은 2026년 10월 17일 만두 조사, 7월 1일 빅맥 가격, 10월 16일 공통 환율을 사용합니다. 웹 루트의 `index.html`과 `assets` 디렉터리가 실행 코드입니다. 기존 Next.js 정적 산출물을 다시 빌드할 필요가 없습니다. 원자료는 `data/mandu-bigmac`에 보관했습니다.

## 가격 검토

- `assets/prices.js`에서 원본 관측을 변경하지 않고 가용 여부와 상품 구성, 출처를 판별합니다. 특정 관측에 대한 재분류는 이 조사판의 ID에 묶여 있습니다. 후속 조사에서는 관측 ID를 재사용하지 마세요.
- 기본 단품 정가는 한국 포함 8개국이며 그중 5개국에서 빅맥과 비교할 수 있습니다. 행사 포함 표시가는 각각 9개국과 6개국입니다. 한국의 기준 가격도 함께 전환합니다.
- `mandu_vs_bigmac_comparison_provisional.csv`와 `provenance.json`은 최초 조사 버전의 산출물입니다. 변경된 순위는 화면의 CSV 다운로드에서 현재 필터 조건으로 계산합니다.
- 새 조사판을 낼 때는 상품별 예외, 세금과 행사 조건, 가격 기준일, `assets/country-notes.js` 해설과 첫 화면 문구를 함께 대조합니다. 지도에서 조사 국가가 추가되면 `assets/price-map.js`의 점과 `assets/app.js`의 두 자리 국가 코드도 갱신합니다.

## 로컬 확인

정적 웹 서버를 저장소 루트에서 실행하면 데이터 파일을 같은 출처에서 읽습니다. 개인 확인용으로 아래 명령을 실행하면 별도 서버 없이 열 수 있는 단일 HTML도 만듭니다.

```sh
node tools/preview.cjs ../output/bibigo-index-preview.html
node --test --test-isolation=none tests/prices.test.cjs
```

통합 테스트는 Node.js 24와 jsdom 26.1.0에서 검증했습니다. jsdom은 테스트 환경에만 필요합니다.

```sh
node tests/interface.cjs ../output/bibigo-index-preview.html
```

웹 페이지의 국가별 링크는 `?country=JP#country`와 같은 형태입니다. `price=observed`는 조사일 표시가, `view=paired`는 빅맥 비교가 가능한 표본을 선택합니다. 미리보기 파일에는 외부 이용 통계 기능이 포함되지 않습니다.
