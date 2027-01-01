# 한국평가금거래소 (랜딩페이지)

실시간 금시세 · 골드바 · 금매입 랜딩페이지입니다. 모바일/태블릿/PC 반응형이며 GitHub Pages로 무료 호스팅됩니다.

- 대표: 길호진 (임시)
- 상호: 한국평가금거래소 (KOREA EVALUATION GOLD)

## 연동된 데이터

| 항목 | 소스 | 갱신 |
|---|---|---|
| 국제 금·은·백금 현재가 | [gold-api.com](https://gold-api.com) | 브라우저에서 60초마다 + Actions 30분마다 |
| 원/달러 환율 | [ExchangeRate-API](https://www.exchangerate-api.com) (open.er-api.com) | 동일 |
| 국내 시세 추이(1년) | Yahoo Finance 일봉으로 최초 백필 후 매일 누적 | Actions |
| 국제 시세 실시간 차트·티커 | TradingView 위젯 | 실시간 |
| 공지 롤링(금시세 뉴스) | Google 뉴스 RSS "금시세 OR 금값" | Actions 30분마다 |

국내 시세(1돈=3.75g)는 `국제시세(USD/oz) × 환율 ÷ 31.1035 × 3.75`에 비율을 곱해 계산합니다.

## 문의 접수

구글 시트 연결 방법은 `scripts/google-apps-script.gs` 맨 위 주석을 참고하고, 발급된 웹앱 주소를 `config.js`의 `inquiry.endpoint`에 넣으세요. 연결 전에는 문의가 이메일 앱으로 전송됩니다.

## 수정 방법

모든 상호·연락처·시세 비율은 **`assets/js/config.js`** 한 파일에서 수정합니다.

- `brand` : 상호, 대표자, 사업자번호, 전화, 주소, 영업시간, 카카오톡/유튜브 링크
- `rates` : 살 때/팔 때 적용 비율 (매장 실제 시세에 맞게 조정)
- `productOffsets` : 제품별 매입시세 차감액
- `manual` : 시세를 직접 입력하고 싶을 때 (자동 계산보다 우선)

## 페이지 구성 (메뉴별 상세페이지)

| 주소 | 내용 |
|---|---|
| `/` | 실시간 금시세 (홈) + 매장 정보 + 메뉴 바로가기 |
| `/chart/` | 시세차트 · 내 금 계산기 |
| `/items/` | 취급품목 |
| `/product/` | 제품안내 |
| `/deal/` | 매입안내 |
| `/faq/` | 자주묻는질문 |
| `/contact/` | 문의하기 |
| `/branch/` | 지점안내 (강서본점 지도) |
| `/about/` | 회사소개 |

각 페이지는 `src/parts/`의 조각으로 만들어집니다. 섹션 내용을 고친 뒤 `python3 scripts/build-pages.py`를 실행하면 모든 페이지가 다시 생성됩니다.
상호·대표·전화·주소·영업시간·카카오톡 ID는 `assets/js/config.js`만 고치면 모든 페이지에 반영됩니다.

## 구조

```
index.html                 랜딩페이지
assets/css/style.css       스타일 (반응형)
assets/js/config.js        사이트 설정
assets/js/app.js           시세 계산·차트·위젯
data/prices.json           Actions가 갱신하는 시세 데이터
data/news.json             Actions가 갱신하는 뉴스
scripts/update-data.mjs    데이터 수집 스크립트
.github/workflows/update-and-deploy.yml   30분마다 수집 + Pages 배포
```

## 배포

Settings → Pages → Source를 **GitHub Actions**로 설정하면 `main` 브랜치에 푸시할 때와 30분마다 자동 배포됩니다.

> 표시되는 시세는 참고용입니다. 실제 운영 전 사업자 정보·개인정보처리방침 문안을 반드시 교체하세요.
