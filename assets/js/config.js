/* =========================================================
 * 한국평가금거래소 - 사이트 설정 파일
 * 상호, 대표자, 연락처, 시세 계산 비율은 여기서만 고치면 됩니다.
 * ========================================================= */
window.SITE_CONFIG = {
  brand: {
    name: "한국평가금거래소",
    nameEn: "KOREA EVALUATION GOLD",
    owner: "길호진",
    bizNo: "000-00-00000 (임시)",
    email: "info@example.com",
    phone: "010-0000-0000",
    address: "서울특별시 ○○구 ○○로 00, 1층 (임시 주소)",
    hours: "평일 09:30 - 19:00 · 토요일 10:00 - 17:00 · 일요일/공휴일 휴무",
    kakao: "https://pf.kakao.com/",          // 카카오톡 채널 주소로 교체
    youtube: "https://www.youtube.com/",     // 유튜브 채널 주소로 교체
    naverMap: "https://map.naver.com/p/search/금거래소"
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

  /* 문의 접수 / 실시간 문의판
   * 구글 시트 연결 후 Apps Script 웹앱 주소를 넣으면 작동합니다 (scripts/google-apps-script.gs 참고).
   * 비어 있으면 문의는 이메일 앱으로 보내고, 실시간 문의판에는 안내 문구가 표시됩니다. */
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
