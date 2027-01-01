/* =========================================================
 * 한국평가금거래소 - 사이트 설정 파일
 * 상호, 대표자, 연락처, 시세 계산 비율은 여기서만 고치면 됩니다.
 * ========================================================= */
window.SITE_CONFIG = {
  brand: {
    name: "한국평가금거래소",
    nameEn: "KOREA EVALUATION GOLD",
    branch: "강서본점",
    owner: "안종국",
    bizNo: "238-71-00648",
    email: "dkswhdrnr1116@gmail.com",
    phone: "02-6954-0182",
    phone2: "010-5704-0182",
    address: "서울특별시 강서구 공항대로 186, 로뎀타워 1층",
    addressNote: "마곡동 · 마곡역 4번 출구 앞",
    hours: "24시간 매입·판매 (오전 10시 ~ 오후 8시 매장 운영, 이후 시간은 매장·출장 예약 진행)",
    hoursShort: "24시간 매입·판매 · 오후 8시 이후 예약",
    kakaoId: "kegold",
    kakao: "",            // 카카오톡 채널 주소가 생기면 입력 (비어 있으면 ID 복사)
    youtube: "",          // 개설 후 입력
    naverMap: "https://map.naver.com/p/search/" + encodeURIComponent("서울 강서구 공항대로 186 로뎀타워"),
    kakaoMap: "https://map.kakao.com/?q=" + encodeURIComponent("서울 강서구 공항대로 186")
  },


  /* 1돈 = 3.75g, 1트로이온스 = 31.1035g */
  unitGram: 3.75,

  /* 국제시세(원화 환산 기준가) 대비 적용 비율 (국내 금 프리미엄 반영, 2026-12-30 참고사이트 기준 보정)
   * buy  = 고객이 살 때(판매가)  /  sell = 고객이 팔 때(매입가)
   * 실제 매장 시세에 맞게 조정하세요. */
  rates: {
    gold24:   { buy: 1.18,  sell: 1.075 },
    gold18:   { sell: 0.738 },   // 24K 매입가 × 비율
    gold14:   { sell: 0.574 },   // 24K 매입가 × 비율
    platinum: { buy: 1.10,  sell: 0.88 },
    silver:   { buy: 1.14,  sell: 0.97 }
  },

  /* 제품안내 가격 기준
   * 기본: 이 사이트의 순금 시세(내가 살 때)를 따라갑니다.
   * 한국금거래소·한국표준금거래소 등 다른 고시가를 따르고 싶으면 아래에 그날 고시가(1돈, 살 때 VAT 포함)를 입력하세요.
   * 예) referencePrice: { label: "한국금거래소", gold24Buy: 675000, silverBuy: 7570, date: "2027-01-01" } */
  referencePrice: null,

  /* 제품 목록: 가격 = 기준시세(1g당) × 무게(g) × (1 + markup) + labor(공임, 원)
   * metal: "gold" 또는 "silver" / img: bar, ring, medal, silver */
  products: [
    { name: "골드바 3.75g",  spec: "1돈 · 순도 99.99%",  metal: "gold",   g: 3.75,  markup: 0.03,  labor: 0,     img: "bar" },
    { name: "골드바 10g",    spec: "순도 99.99%",        metal: "gold",   g: 10,    markup: 0.025, labor: 0,     img: "bar" },
    { name: "골드바 37.5g",  spec: "10돈 · 순도 99.99%", metal: "gold",   g: 37.5,  markup: 0.02,  labor: 0,     img: "bar" },
    { name: "골드바 100g",   spec: "순도 99.99%",        metal: "gold",   g: 100,   markup: 0.015, labor: 0,     img: "bar" },
    { name: "순금 돌반지",   spec: "1돈 · 24K",          metal: "gold",   g: 3.75,  markup: 0,     labor: 40000, img: "ring" },
    { name: "순금 기념메달", spec: "5돈 · 24K",          metal: "gold",   g: 18.75, markup: 0,     labor: 60000, img: "medal" },
    { name: "골드바 1kg",    spec: "순도 99.99%",        metal: "gold",   g: 1000,  markup: 0.01,  labor: 0,     img: "bar" },
    { name: "실버바 1kg",    spec: "순도 99.99%",        metal: "silver", g: 1000,  markup: 0,     labor: 0,     img: "silver" }
  ],

  /* 제품별 매입시세: 24K 매입가(1돈)에서 차감할 금액 */
  productOffsets: [
    { name: "골드바", off: 0 },
    { name: "3대 마크 주물금", off: 5000 },
    { name: "검인 반지, 메달", off: 15000 },
    { name: "검인 목걸이, 팔찌", off: 20000 }
  ],
  silverBarRate: 0.93, // 실버바 1kg 매입가 = 은 매입가(g) × 1000 × 비율

  /* 시세를 직접 입력하고 싶을 때: null 대신 값을 넣으면 자동 계산보다 우선 적용
   * 예) manual: { gold24: { buy: 670000, sell: 610000 }, gold18: { sell: 450000 } } */
  manual: null,

  /* 문의 접수
   * 구글 시트 연결 후 Apps Script 웹앱 주소를 넣으면 작동합니다 (scripts/google-apps-script.gs 참고).
   * 비어 있으면 문의는 이메일 앱으로 전송됩니다. */
  inquiry: {
    endpoint: ""
  },

  /* 실시간 데이터 소스 (브라우저에서 직접 호출, CORS 허용 API) */
  live: {
    metals: "https://api.gold-api.com/price/", // + XAU / XAG / XPT
    fx: "https://open.er-api.com/v6/latest/USD",
    refreshSec: 60
  }
};
