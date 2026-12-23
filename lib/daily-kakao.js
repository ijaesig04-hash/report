/* 일일 업무보고: 카카오톡 공식 공유. 그림을 누르면 바로 열리는 말풍선 한 장을 보낸다.
   키(카카오디벨로퍼스 앱의 JavaScript 키)는 저장소에 넣지 않고, 시작 링크(/directmall/daily/#j=…)를 한 번 누른 작성용 폰에만 저장한다.
   키가 없으면 daily.html은 카드와 이미지를 나눠 보내는 방식으로 동작한다. */
const DailyKakao = (() => {
  'use strict';
  const NAME = 's1-daily-j', SDK = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js';
  const key = () => { try { const k = localStorage.getItem(NAME) || ''; return /^[0-9a-f]{32}$/.test(k) ? k : ''; } catch { return ''; } };
  /* 설치용 껍데기(/directmall/daily/)가 이 화면을 액자처럼 띄우므로, 카톡 앱을 여는 일은 바깥 화면에서 한다 */
  const win = () => { try { return top.location.origin === location.origin ? top : window; } catch { return window; } };
  /* 카카오디벨로퍼스 [도구 > 메시지 템플릿]에서 만든 틀 번호(비밀 아님). 0이면 기본 틀로 보내고, 기본 틀은 버튼 한 개를 뺄 수 없다.
     틀: 피드 A형, 이미지 ${IMG} 600x800, 제목·본문·버튼 없음, 링크 report/daily-view.html#room */
  const TPL = 140314;
  let loading = null;
  function load() {
    return loading ||= new Promise((ok, no) => {
      const w = win(), done = () => { try { if (!w.Kakao.isInitialized()) w.Kakao.init(key()); ok(w.Kakao); } catch (e) { no(e); } };
      if (w.Kakao) return done();
      const s = w.document.createElement('script'), t = setTimeout(() => no(Error('sdk timeout')), 15000);
      s.src = SDK; s.crossOrigin = 'anonymous'; s.onload = () => { clearTimeout(t); done(); }; s.onerror = () => { clearTimeout(t); no(Error('sdk')); };
      w.document.head.append(s);
    }).catch(e => { loading = null; throw e; });
  }
  /* 카카오 서버에 그림을 올린다(최대 100일 보관 뒤 자동 삭제) */
  async function upload(blob) {
    const K = await load(), w = win(), d = new w.DataTransfer();
    d.items.add(new w.File([blob], 'report.png', { type: blob.type }));
    const r = await Promise.race([K.Share.uploadImage({ file: d.files }), new Promise((_, no) => setTimeout(() => no(Error('image timeout')), 20000))]);
    const u = r && r.infos && r.infos.original && r.infos.original.url; if (!u) throw Error('image'); return u;
  }
  /* 키와 도메인이 맞는지: 작은 그림을 하나 올려 본다 */
  async function check() {
    const c = document.createElement('canvas'); c.width = c.height = 400; const g = c.getContext('2d'); g.fillStyle = '#ebeff8'; g.fillRect(0, 0, 400, 400);
    await upload(await new Promise(k => c.toBlob(k, 'image/png')));
  }
  const why = e => { let t = e && (e.message || e.msg || e.error_description || e.code) || e; if (t && typeof t === 'object') try { t = JSON.stringify(t); } catch { t = ''; } return String(t || '알 수 없음').slice(0, 80); };
  /* 버튼을 누른 바로 그 순간에 불러야 카톡이 열린다. 먼저 upload()까지 끝내 둘 것.
     그림만 보낸다(사용자 지시: 제목·설명 글을 붙이지 말 것). 앱 이름 줄은 카카오가 자동으로 붙인다 */
  function send({ image, width, height, name, url }) {
    if (TPL) try { return win().Kakao.Share.sendCustom({ templateId: TPL, templateArgs: { IMG: image } }); } catch { /* 아래 기본 틀로 */ }
    const link = { mobileWebUrl: url, webUrl: url }, content = { imageUrl: image, imageWidth: width, imageHeight: height, link };
    const go = c => win().Kakao.Share.sendDefault({ objectType: 'feed', content: c, buttonTitle: '현황판 열기' });
    try { go(content); } catch { go({ ...content, title: name }); }
  }
  return { get on() { return !!key(); }, upload, send, check, why };
})();
