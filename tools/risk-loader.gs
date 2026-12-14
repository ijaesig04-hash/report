/* 위험예지활동 서버 — 자동 업데이트 로더 (loader.gs 로 한 번만 붙여넣기)
   실제 코드는 GitHub(tools/risk-core.js)에서 5분마다 받아 실행 → 앞으로 고쳐도 다시 붙여넣기·배포 필요 없음.
   이 파일의 doGet/doPost가 Code.gs의 것보다 나중에 읽혀서 대신 동작함 (Code.gs는 지우지 않아도 됨) */
var RISK_CORE_URL = 'https://raw.githubusercontent.com/ijaesig04-hash/report/main/tools/risk-core.js';
function riskCore_() {
  var c = CacheService.getScriptCache(), src = c.get('risk_src');
  if (!src) {
    try {
      var r = UrlFetchApp.fetch(RISK_CORE_URL + '?t=' + Date.now(), { muteHttpExceptions: true });
      if (r.getResponseCode() === 200 && /return \{ doPost/.test(r.getContentText())) {
        src = r.getContentText(); c.put('risk_src', src, 300); c.put('risk_bak', src, 21600);
      }
    } catch (e) {}
    if (!src) src = c.get('risk_bak');
  }
  if (!src) return null;
  return new Function(src)();
}
function doPost(e) { var k = riskCore_(); return k ? k.doPost(e) : doPostOld_(e); }
function doGet(e) { var k = riskCore_(); return k ? k.doGet(e) : riskOut_({ ok: false, error: 'core' }); }
function doPostOld_(e) { return riskOut_({ ok: false, error: '서버 준비 중 — 잠시 후 자동으로 다시 보냅니다' }); }
function riskOut_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
/* 권한 받기용 — 처음 한 번 이 함수를 골라 ▷실행 → 권한 허용 (오류가 떠도 괜찮아요) */
function 권한허용() { UrlFetchApp.fetch('https://raw.githubusercontent.com/ijaesig04-hash/report/main/ver.txt'); LockService.getScriptLock(); CacheService.getScriptCache(); SpreadsheetApp.openById('1L7OrYohAY3x1ZnlrQjcsoO0FU5mKO972XFUoiUKoDiA'); }
