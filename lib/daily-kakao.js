/* 일일 업무보고: 카카오톡 공식 공유. 그림을 누르면 바로 열리는 말풍선 한 장을 보낸다.
   KEY는 카카오디벨로퍼스 앱의 JavaScript 키. 원래 화면에 드러나는 값이고 등록한 도메인에서만 동작한다(REST API 키·어드민 키는 절대 넣지 말 것).
   비어 있으면 daily.html은 카드와 이미지를 나눠 보내는 방식으로 동작한다. */
const DailyKakao = (() => {
  'use strict';
  const KEY = '', SDK = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.4/kakao.min.js';
  /* 설치용 껍데기(/directmall/daily/)가 이 화면을 액자처럼 띄우므로, 카톡 앱을 여는 일은 바깥 화면에서 한다 */
  const win = () => { try { return top.location.origin === location.origin ? top : window; } catch { return window; } };
  let loading = null;
  function load() {
    return loading ||= new Promise((ok, no) => {
      const w = win(), done = () => { try { if (!w.Kakao.isInitialized()) w.Kakao.init(KEY); ok(w.Kakao); } catch (e) { no(e); } };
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
  /* 버튼을 누른 바로 그 순간에 불러야 카톡이 열린다. 먼저 upload()까지 끝내 둘 것 */
  function send({ image, size, title, text, url, button }) {
    const link = { mobileWebUrl: url, webUrl: url };
    win().Kakao.Share.sendDefault({ objectType: 'feed', content: { title, description: text, imageUrl: image, imageWidth: size, imageHeight: size, link }, buttons: [{ title: button, link }] });
  }
  return { on: !!KEY, upload, send };
})();
