/**
 * 한국평가금거래소 - 문의 접수용 Google Apps Script
 *
 * 설치 방법 (5분)
 * 1. 구글 시트를 새로 만들고, 1행에 제목을 적습니다:
 *    접수일시 | 이름 | 연락처 | 품목 | 내용 | 상태
 * 2. 시트 메뉴 [확장 프로그램 → Apps Script]를 열고 이 파일 내용을 붙여넣은 뒤 저장합니다.
 * 3. [배포 → 새 배포 → 유형: 웹 앱] 선택
 *    - 실행 사용자: 나
 *    - 액세스 권한: 모든 사용자
 * 4. 배포 후 나오는 웹 앱 URL을 assets/js/config.js 의 inquiry.endpoint 에 넣습니다.
 *
 * 상담을 마친 문의는 시트의 '상태' 칸에 "완료"라고 적으면 홈페이지에 '상담완료'로 표시됩니다.
 * 홈페이지에는 이름 가운데 글자와 전화번호 가운데 자리가 가려진 상태로만 공개됩니다.
 */

function doPost(e) {
  var p = e.parameter || {};
  var name = String(p.name || "").slice(0, 20);
  var phone = String(p.phone || "").replace(/[^0-9-]/g, "").slice(0, 13);
  if (!name || phone.replace(/\D/g, "").length < 10) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false }));
  }
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  sheet.appendRow([new Date(), name, phone, String(p.type || "").slice(0, 20), String(p.message || "").slice(0, 1000), "접수"]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var last = sheet.getLastRow();
  var items = [];
  if (last >= 2) {
    var start = Math.max(2, last - 29);
    var rows = sheet.getRange(start, 1, last - start + 1, 6).getValues().reverse();
    items = rows.map(function (r) {
      return {
        date: Utilities.formatDate(new Date(r[0]), "Asia/Seoul", "yyyy.MM.dd"),
        name: maskName(String(r[1])),
        phone: maskPhone(String(r[2])),
        type: String(r[3]),
        status: String(r[5] || "접수")
      };
    });
  }
  return ContentService.createTextOutput(JSON.stringify({ items: items })).setMimeType(ContentService.MimeType.JSON);
}

function maskName(n) {
  if (n.length <= 1) return n;
  if (n.length === 2) return n[0] + "*";
  return n[0] + "*" + n.slice(-1);
}

function maskPhone(p) {
  var d = p.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(0, 3) + "-****-" + d.slice(-4) : "****";
}
