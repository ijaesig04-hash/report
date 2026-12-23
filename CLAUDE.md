# CLAUDE.md — 작업 안내

## 사용자
- 이재식 · 에스원 북서울지사 서비스파트장
- 주 업무: 회사 서비스 업무 관련 자료 취합, 보고서·현황 분석 지표 제작
- 앞으로 사업팀이나 본부로 옮기면 **여러 지사를 함께 관리**하는 보고서가 필요해질 수 있음
  → 새 작업은 가능하면 지사를 쉽게 추가할 수 있게 만든다 (지사명·데이터를 코드에 박아 넣지 않기)
- 답변은 한국어로, 전문용어보다 쉬운 말로 설명한다

## 이 저장소: 북서울 서비스 Report
- GitHub Pages 배포 주소: https://ijaesig04-hash.github.io/report/
- 휴대폰 홈 화면에 설치해 쓰는 웹앱(PWA)

| 파일 | 내용 |
|---|---|
| `index.html` | 메인 리포트 (지사·차량·개인 서비스 지표, 고객체감, 운전성향, 근무표, 브리핑 등). 데이터·이미지가 파일 안에 함께 들어 있어 약 7MB |
| `patrol.html` | 구역별 담당차량(출동차량) 조회 |
| `risk.html` | 작업전 위험예지활동 보고 |
| `daily.html` | 아침 카톡 일일 업무보고 작성 → **대시보드 이미지 한 장**으로 그려 카톡 공유(사용자 고정 지시: 글 양식으로 되돌리지 않기). 디자인은 **에스원 최신 공식 양식**(사건사고 보고체계 화면) 기준(사용자 지시): 연한 회청색 바탕 #ebeff8, 흰 카드 #fbfcff + 옅은 테두리 #dbe2ef + 옅은 그림자, 남파랑 #0033a0 강조, 소제목 옆 세로줄, 알약 태그, 선택 살구색 #faf0e6. 빨강 #d92d20은 미처리에만, 색 칠한 칸을 늘어놓지 않기(촌스럽다는 평). 무사고 태그는 은은한 그라데이션, 운전 주의군이 전원 양호면 초록 빛·체크 배지·"아주 좋아요" 태그(사용자 지시). 운전 주의군은 호차가 아니라 **개인별**: 칸을 누르면 지사원 명단이 세로로 뜨고 여러 명 선택, 인원수 자동(사용자 지시). 명단은 `index.html`의 `STAFF`(호차 조)를 열 때 읽으므로 형식을 바꾸면 `roster()`도 고친다. 이름은 직원용 화면에서만 보이고 카톡 이미지·문구에는 인원수만. **사진을 넣으면 폰 안에서 읽어 건수를 채운다**(`lib/daily-read.js` 표 해석, `ocr/` 글자 읽기): 공사일정 줄 수, VOC 처리상태·다음 처리 일시·차량, 운전성향 주의. 사진은 AI나 외부로 보내지 않는다(사용자 결정). VOC는 기본이 처리중이고, 다음 처리 일시가 지나면 처리 지연, 접촉 전이면 미처리. 아직 안 읽은 사진은 화면을 열 때 버튼 없이 읽고, 사진이 있는데 못 읽으면 옛 숫자를 비워 보내기를 막고, VOC 사진이 있으면 "VOC 없음"은 두 번 눌러야 한다(`S.got`, 읽는 방식을 크게 고치면 `RV`를 올림, 옛 숫자를 남기지 말 것). 지연·미처리는 빨간 경광등과 함께 **차량별로** 표시(사용자 지시, 개인 이름 금지, 이름→차량은 `STAFF`). 금일 공사는 호차·내용 없이 **전체 건수만**(사용자 지시). 좌측 상단에 빨간 "언제나 안심 에스원" 로고(`lib/daily-logo.js`, `renew.html`의 `LOGO`와 같은 원본)와 그 오른쪽에 제목·지사명(사용자 지시, 파란 S1 마크 아님). **카카오 공식 공유**(`lib/daily-kakao.js`)는 카카오 JavaScript 키를 저장소에 넣지 않고 시작 링크(`/directmall/daily/#j=…`)를 누른 작성용 폰에만 저장한다. 켜지면 누르면 열리는 정사각형 현황판 한 장(`sendOne`, `board(…,'card')`)으로 보낸다(사용자 결정). 꺼져 있거나 실패하면 보낼 때는 **① 누르는 카드 → ② 현황판 이미지** 순서의 창이 뜸(이미지를 먼저 보내면 카톡으로 넘어간 채 카드가 빠짐, 실제로 두 번 빠짐)(비밀번호를 정한 상태면 주소는 `daily-view.html#room`)(카톡 이미지는 눌러도 안 열리므로 빼지 말 것). 고칠 때마다 `<meta name="daily-ver">`(daily-view.html은 `view-ver`)와 `daily-sheet.js?v=`(daily-view.html에도 있음)를 올린다(열려 있는 화면이 최신으로 바뀌는 기준). 입력값·사진은 폰 브라우저에만 저장, 글꼴은 `lib/Pretendard-*`. **앱 설치는 별도 주소** `/directmall/daily/`(작성용)·`/directmall/daily-view/`(직원용)에서 한다: /report/ 안에서는 북서울 Report 앱이 깔린 폰에 따로 설치되지 않기 때문. 브라우저로 daily.html·daily-view.html을 열면 이 주소로 넘어가 큰 설치 화면이 나옴. **주소·코드를 붙여넣게 하지 않는다**(사용자 고정 지시): 작성용은 시작 링크(`/directmall/daily/#k=…`, 열쇠는 비공개)를 한 번 누르면 켜짐. 껍데기(매니페스트·아이콘·설치 버튼)만 `ijaesig04-hash/directmall` 저장소에 있고 화면은 이 저장소의 daily.html·daily-view.html을 그대로 띄움(보관 자료·비밀번호 공유) |
| `daily-view.html` | 직원이 카톡 링크로 여는 보고 화면(공사 칸을 누르면 공사일정 사진). 자료는 폰에서 암호화해 Supabase `s1-daily-report`에 7일 보관, 푸는 열쇠는 링크 `#` 뒤에만 있음. `#` 없이 열면 **직원용 고정 주소**: 공용 비밀번호를 넣으면 마지막에 올린 보고를 사진까지 보여 줌(`lib/daily-room.js`, DB 함수 `daily_room_put`·`daily_room_get`, 비밀번호 20번 틀리면 15분 막힘). 비밀번호는 파트장이 daily.html에서 정하며 저장소·채팅에 적지 않기. 올리기 코드는 저장소에 넣지 않기. `daily.html`의 무사고 일수는 `index.html`의 북서울 최근 사고일을 읽어 `liveDays`와 같은 식으로 계산 |
| `directmall.html` | **앱 안 연결 페이지.** 홍보 스튜디오 본체는 별도 저장소 `ijaesig04-hash/directmall`의 `index.html`. 이 파일은 그 본체를 fetch해서 그 자리에 띄움(주소는 /report/ 그대로 → Report 앱 범위 안이라 크롬 주소창이 안 생김). 리포트 메뉴(PROD_URL·영업 탭)는 반드시 이 `directmall.html`을 가리킬 것 — /directmall/ 주소로 직접 연결하면 앱 범위 밖이라 주소창이 뜸. fetch에 `?t=` 붙이지 말 것(sw.js가 index 캐시로 착각) |
| `roleplay.html` | **AI 고객 응대 롤플레잉** — AI가 까다로운 고객 역을 맡고 직원이 음성으로 응대 연습 → 점수·피드백, 파트장 현황. 상단 `RP_API`가 비어 있으면 데모 모드. AI 서버 코드는 `tools/roleplay.gs`(Apps Script, Gemini), 처음 설정 안내는 `roleplay-setup.html`. 응대 상황은 `SCEN` 배열 |
| `tools/screen_check.js` | 휴대폰 크기(390px) 화면 점검 — 탭마다 캡처하고 오류·화면 넘침을 찾음 |
| `.claude/skills/` | 반영 작업 순서·체크리스트(스킬), 화면 점검·다듬기 스킬(impeccable) |
| `docs/다른프로젝트용_디자인스킬.md` | 다른 프로젝트용 디자인 스킬 보관함 (Taste · Awesome Design) — **이 리포트에는 쓰지 않음** |
| `tools/verify.py` | 반영 검사 — bsr-ver 갱신·NEWS 새 소식·근무표 원본 사진 교체·스크립트 문법·스타일 괄호 확인 |
| `.claude/settings.json` | 플러그인(frontend-design · claude-code-setup), 자주 쓰는 명령 미리 허용, 자동 검사 장치(훅) 설정 |
| `.claude/hooks/` | 자동 검사 장치: 커밋 직전 `verify.py` 실행(실패 시 커밋 막음) · 1.5MB 넘는 파일 통째 읽기 막기 |
| `sw.js` | 빠른 열기·오프라인용 서비스워커. **새 html 페이지를 추가하면 navigate 허용 목록 정규식에 추가해야 함** |
| `manifest.json`, `icon-*.png` | 앱 설치 정보·아이콘 |
| `404.html`, `report-1023x.html` | 옛 주소 → 최신 화면으로 이동 |
| `.github/workflows/daily-check.yml` + `.github/scripts/check.py` | 매일 07:30(KST) 사이트 접속·자료 기준일·월말/근무표 점검 후 필요하면 `[점검]` 이슈 생성 |

## 작업 규칙
- 지표 반영할 때마다 `index.html`의 `<meta name="bsr-ver">` 값을 갱신한다 (휴대폰 화면 자동 새로고침 기준)
- `check.py`는 `index.html` 안의 데이터 형식(예: `{d:"YYYY-MM-DD", br:`, `"YYYY-MM-DD":{"period"`, `var DRIVE`)을 읽는다. 데이터 형식을 바꾸면 `check.py`도 함께 고친다
- 커밋 메시지는 한국어로, 무엇을 반영했는지 짧게 적는다 (예: "고객체감 10/30 반영 (발송 175, 응답 55)")
- 지표·근무표·운전성향 반영 작업에는 저장소의 `.claude/skills/bukseoul-report-update/SKILL.md` 스킬을 따른다
  - claude.ai 계정에 올린 **예전 스킬(`anthropic-skills:bukseoul-report-update`)은 쓰지 않는다** — 수동 업로드·파일 이름 바꾸기 안내 등 옛 방식이라 지금과 맞지 않음
- 반영 후 push 전에 `node tools/screen_check.js index.html <폴더>`로 휴대폰 크기 화면 점검(탭별 캡처·오류 확인)을 한다
- 커밋하면 `tools/verify.py`가 자동으로 돌아 검사한다. 막히면 알려준 문제를 고치고 다시 커밋한다 (검사를 끄거나 건너뛰지 않기)
- **근무표를 고칠 때는 표(DUTY)와 함께 🗂️ 원본 사진(`DUTY_IMG`)도 항상 같은 날 최신 사진으로 교체한다** (사번 칸은 흰색으로 가림). 표만 바꾸고 원본을 빼먹지 않기
- 폰 푸시 알림은 **지표 · 자료 업데이트 소식만** 보낸다 (`push.py`: tabs에 cmp·veh·ppl·mgt·eval·cs·alm·drv·duty가 있는 공개 소식). 기능 · 화면 변경 소식은 tabs를 ["home"]으로 두거나 `nopush:1`을 title 앞에 넣는다
- 회사 내부 자료이므로 페이지는 `noindex` 유지, 개인정보는 필요한 범위만 표시한다
- 화면 점검·다듬기는 `/impeccable audit`(점검) · `/impeccable polish`(마무리) 등을 쓴다
  - 리포트는 **업무용 화면(Operate 모드)** — 화려함보다 한눈에 읽히는 것이 우선. 지금 디자인을 지키며 다듬기만 하고, 통째로 새로 디자인하지 않는다
  - 바로 고치지 말고 **고칠 점 목록을 먼저 보여주고** 허락받은 것만 고친다. 지표 숫자·문구는 바꾸지 않는다
  - impeccable의 자동 훅(편집할 때마다 검사)은 설치하지 않았다 — 매일 반영 작업이 느려지지 않게
- `docs/다른프로젝트용_디자인스킬.md`의 Taste · Awesome Design 스킬은 **이 저장소에 설치하거나 적용하지 않는다** (다른 프로젝트용)

## 앞으로의 확장 방향 (참고)
여러 지사를 다루게 되면:
1. 지표 데이터를 지사별 파일(예: `data/북서울.json`)로 분리
2. 화면은 공통 하나로 두고 지사를 골라 보기
3. 전체 지사 비교(순위표·추이 그래프) 화면 추가
- **NEWS(업데이트 이력)는 14일 지난 항목을 정리한다** — 뺀 항목은 `docs/news-archive.md`에 원문으로 보관 (앱의 이력·N 표시는 최근 소식만 사용)
- 업데이트 이력은 📊 지표·자료(데이터 탭 포함) / 🛠️ 기능·화면으로 구분해 보여 준다. 폰 알림은 지표·자료 소식만 (기능 소식은 `nopush:` 접두어 + tabs ["home"])
- 직원용 처음 이용 안내는 `index.html`의 `GUIDE` 배열, 현장 도움말은 `HELP` 배열 — 둘 다 이름 버튼 → 📖 사용 안내 · 도움말 한 화면(GUIDE는 「📖 처음 이용」 분류). 메뉴·기능이 바뀌면 함께 고친다
- **VOC 개인별 리스트(체감/VOC 탭)에서 서비스팀장(원종범)은 항상 뺀다** — 사용자 고정 지시. 화면에서 자동으로 걸러짐(`/원종범|서비스팀장/` 필터)
- 고객체감에는 **공사팀(직무 공사 · 공사품질)을 넣지 않는다** — 사용자 고정 지시. 엑셀에 공사 건이 있어도 CSR·CSD(발송·응답 합계 포함)에서 뺀다. 이름은 한지훈(공사)
- **화면 정렬·배열은 항상 직접 점검한다** (사용자 고정 지시): 새 메뉴·화면을 만들거나 고칠 때마다 390px로 찍어서 글자 줄바꿈(한글은 word-break:keep-all), 넘침, 큰 글씨 안에 작은 정보가 섞임, 태그 줄바꿈, 제목 잘림 등을 확인하고 어색한 곳은 알아서 정리한 뒤 올린다
- **AI 응대 서버 로직은 tools/roleplay-core.js 에서 고친다** — Apps Script(tools/roleplay.gs)는 이 파일을 GitHub raw에서 5분 캐시로 읽어 new Function으로 실행하는 고정 로더. 사용자에게 다시 붙여넣기·배포를 시키지 않는다 (로더 자체를 바꿔야 할 때만 예외). 파일 끝 `return { doPost: doPost, doGet: doGet };` 유지
- **AI 현장 진단(diag.html)** — 사진·글·음성 질문 → 서버(`roleplay-core.js`의 `diag`)가 ①질문에서 검색어 뽑기 ②`kb/kb.dat`에서 매뉴얼·장애사례 조각 검색 ③근거 문서와 함께 답. `kb/kb.dat`는 gzip+ChaCha20 암호화 묶음, 열쇠는 Apps Script 스크립트 속성 `KB_KEY`와 claude.ai 프로젝트 문서 `ai-diagnosis/00_KB_KEY_안내.md`에만 있음(저장소에 넣지 않기). 새 자료 추가: `KB_KEY=... python3 tools/kb_build.py --add 목록.tsv`(제목·manual|case|memo·원문경로, 같은 제목은 교체) → kb.dat만 커밋하면 6시간 안에 자동 반영. 「핵심 메모」(memo)는 매 질문에 항상 붙음
- **ver.txt는 index.html의 bsr-ver와 항상 같아야 한다** — 앱과 sw.js가 새 버전인지 확인할 때 이 작은 파일만 읽는다(6MB 화면을 통째로 받지 않음). `tools/verify.py`가 자동으로 맞춰 주므로 커밋할 때 `git add ver.txt`를 꼭 같이 한다. 다르면 누구도 새 화면을 못 받는다.
- **AI 사용 한도** (진단 · 롤플레잉 · 통역): 북서울지사 직원(STAFF + DEPTS 이름)은 무제한, 그 외(타지사 · 본사 · 직접 입력 이름)는 메뉴별 하루 2번. 화면은 index가 저장한 `bsr_free` 명단으로, 서버는 `roleplay-core.js`의 `BS_FREE` 명단으로 판단 → **직원이 바뀌면 두 곳(STAFF·DEPTS와 BS_FREE)을 같이 고친다**
- **위험예지 서버 로직은 tools/risk-core.js 에서 고친다** — 다른 구글 계정의 Apps Script 「위험예지활동」 프로젝트에 붙인 `loader.gs`(=tools/risk-loader.gs)가 GitHub raw에서 5분 캐시로 읽어 실행. 기존 Code.gs는 그대로 두되 doGet/doPost는 loader가 대신함. 데이터는 스크립트 속성 RK_RECORDS, 공용 시트(위험예지활동_데이터)는 등록 즉시 + 10분마다 갱신. **관리자 PIN은 저장소에 넣지 않는다** (Code.gs의 SHARED_PIN을 그대로 읽음). 확인: 웹앱 주소에 `?action=ping`
- **계약처 재계약 대시보드(renew.html)** — 자료는 같은 폴더의 seed.json(재계약 현황)·master.json(계약처 목록)·cctv.json. 고치면 `<meta name="renew-ver">`를 올린다(열 때 자동 새로고침 기준). 견적서는 **쪽마다 A4 한 장(794×1123)에 딱 맞게** `fitPages()`가 간격·글자를 줄이고 그래도 넘치면 비율 축소 — PDF가 다음 쪽으로 잘려 넘어가지 않게 할 것(사용자 불변 원칙). 고친 뒤엔 PDF를 실제로 만들어 쪽 수·잘림·표지 무늬·맞춤법을 확인한다
