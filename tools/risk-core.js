/* 작업전 위험예지활동 — 서버 본체 (Apps Script가 GitHub에서 5분마다 받아 실행)
   ★ 고칠 때는 이 파일만 고친다. Apps Script(위험예지활동 프로젝트)의 loader.gs가 읽어 실행함 → 다시 붙여넣기·배포 필요 없음
   데이터: 스크립트 속성 RK_RECORDS(실적) · RK_ROSTER(명단) · RK_TARGET(월 목표) — 기존 Code.gs와 같은 곳
   12/14 고침
   - 계약처(place)도 저장 → 같은 날 다른 고객처에서 같은 작업을 해도 각각 1건
   - 같은 기록 판단: 같은 id(다시 보내기) 이거나, 날짜·이름·호수·계약처·목적·작업이 모두 같을 때만
   - 여러 명이 동시에 올려도 기록이 사라지지 않게 잠금(LockService)
   - 등록하자마자 공용 시트(위험예지활동_데이터)에 바로 반영 (예전엔 10분마다) */
/* 관리자 PIN은 저장소에 두지 않음 — Apps Script 안의 기존 Code.gs 값(SHARED_PIN)을 그대로 씀 */
function pin_() { try { if (typeof SHARED_PIN !== 'undefined') return String(SHARED_PIN); } catch (e) {} return P_().getProperty('ADMIN_PIN') || '\u0000no-pin'; }
var RECORDS_KEY = 'RK_RECORDS', ROSTER_KEY = 'RK_ROSTER', TARGET_KEY = 'RK_TARGET';
var SHEET_ID = '1L7OrYohAY3x1ZnlrQjcsoO0FU5mKO972XFUoiUKoDiA';

function P_() { return PropertiesService.getScriptProperties(); }
function getJ_(k) { var v = P_().getProperty(k); if (!v) return []; try { return JSON.parse(v); } catch (e) { return []; } }
function getRecords() { return getJ_(RECORDS_KEY); }
function saveRecords(r) { P_().setProperty(RECORDS_KEY, JSON.stringify(r || [])); }
function getRoster() { return getJ_(ROSTER_KEY); }
function saveRoster(r) { P_().setProperty(ROSTER_KEY, JSON.stringify(r || [])); }
function getTarget() { var v = P_().getProperty(TARGET_KEY); return v ? Number(v) : 0; }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function t_(v) { return String(v == null ? '' : v).trim(); }
function normDay_(v) { var m = t_(v).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
function sameRec_(a, b) {
  if (a.id && b.id && a.id === b.id) return true;
  return t_(a.date) === t_(b.date) && t_(a.name) === t_(b.name) && t_(a.ho) === t_(b.ho) &&
    t_(a.place) === t_(b.place) && t_(a.purpose) === t_(b.purpose) && t_(a.work) === t_(b.work);
}
function withLock_(fn) {
  var lk = LockService.getScriptLock(); lk.waitLock(20000);
  try { return fn(); } finally { lk.releaseLock(); }
}
function syncSheet_() {
  try {
    var sh = SpreadsheetApp.openById(SHEET_ID).getSheets()[0];
    var rows = [['date', 'name', 'ho', 'place', 'purpose', 'work', 'createdAt']];
    getRecords().forEach(function (r) { rows.push([r.date || '', r.name || '', r.ho || '', r.place || '', r.purpose || '', r.work || '', r.createdAt || '']); });
    sh.clearContents();
    sh.getRange(1, 1, rows.length, 7).setNumberFormat('@').setValues(rows);
  } catch (e) {}
}

function doGet(e) {
  var p = e && e.parameter ? e.parameter : {}, action = p.action || 'roster', key = p.key || '';
  if (action === 'ping') return out({ ok: true, core: 'risk-core 12/14' });
  if (action === 'roster') return out({ ok: true, roster: getRoster(), target: getTarget() });
  if (action === 'get') {
    if (key !== pin_()) return out({ ok: false, error: '관리자 PIN 오류' });
    return out({ ok: true, records: getRecords(), roster: getRoster(), target: getTarget() });
  }
  if (action === 'daily') {   /* 날짜·이름별 건수 (계약처·내용은 내보내지 않음) */
    var m = {};
    getRecords().forEach(function (r) {
      var d = normDay_(r.date), n = t_(r.name);
      if (!d || !n || n.indexOf('테스트') >= 0) return;
      var k = d + '|' + n; if (!m[k]) m[k] = [d, n, 0]; m[k][2]++;
    });
    return out({ ok: true, rows: Object.keys(m).map(function (k) { return m[k]; }), roster: getRoster(), target: getTarget() });
  }
  return out({ ok: false, error: '허용되지 않은 요청입니다.' });
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}'), action = data.action || '', key = data.key || '';
    if (action === 'addRecords') {   /* 직원용 — PIN 없이 등록 */
      var recs = Array.isArray(data.records) ? data.records : [];
      if (!recs.length) return out({ ok: false, error: '등록할 실적이 없습니다.' });
      var added = 0;
      var total = withLock_(function () {
        var old = getRecords();
        recs.forEach(function (r) {
          if (!r) return;
          var n = { id: r.id || Utilities.getUuid(), date: t_(r.date), name: t_(r.name), ho: t_(r.ho), place: t_(r.place),
                    purpose: t_(r.purpose), work: t_(r.work), createdAt: r.createdAt || new Date().toISOString() };
          if (!old.some(function (o) { return sameRec_(o, n); })) { old.push(n); added++; }
        });
        saveRecords(old);
        return old.length;
      });
      if (added) syncSheet_();
      return out({ ok: true, count: total, added: added });
    }
    if (key !== pin_()) return out({ ok: false, error: '관리자 PIN 오류' });
    if (action === 'setRoster') { saveRoster(Array.isArray(data.roster) ? data.roster : []); return out({ ok: true, roster: getRoster() }); }
    if (action === 'addRoster') {
      var nm = t_(data.name); if (!nm) return out({ ok: false, error: '직원명을 입력하세요.' });
      var ro = getRoster(); if (ro.indexOf(nm) < 0) ro.push(nm); saveRoster(ro); return out({ ok: true, roster: ro });
    }
    if (action === 'removeRoster') {
      var rn = t_(data.name), rr = getRoster().filter(function (x) { return x !== rn; }); saveRoster(rr); return out({ ok: true, roster: rr });
    }
    if (action === 'setTarget') { var tg = Number(data.target || 0); P_().setProperty(TARGET_KEY, String(tg)); return out({ ok: true, target: tg }); }
    if (action === 'clearRecords') { withLock_(function () { saveRecords([]); }); syncSheet_(); return out({ ok: true }); }
    return out({ ok: false, error: '알 수 없는 요청입니다.' });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

return { doPost: doPost, doGet: doGet };
