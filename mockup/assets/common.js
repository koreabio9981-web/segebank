/* 소개뱅크 시안 공통 스크립트: 샘플 데이터, 시안용 저장소, 화면 도우미 */

/* ===== 샘플 데이터 ===== */
const SEED = {
  binary: {kim01:{L:'lee22',R:'yoon4'}, lee22:{L:'choi3',R:'jung5'}, yoon4:{L:'seo8',R:'kang2'}, choi3:{L:'park7'}, kang2:{R:'han9'}},
  categories: ['식품', '건강', '생활', '뷰티', '가전'],
  members: [
    {id:'kim01',name:'김민수',grade:'골드',sponsor:'root',status:'정상',joined:'2026-03-02',sales:4200000,pv:6200000},
    {id:'lee22',name:'이서연',grade:'실버',sponsor:'kim01',status:'정상',joined:'2026-05-11',sales:1850000,pv:1450000},
    {id:'park7',name:'박준호',grade:'판매원',sponsor:'kim01',status:'정상',joined:'2026-07-20',sales:620000,pv:380000},
    {id:'yoon4',name:'윤지아',grade:'실버',sponsor:'kim01',status:'정상',joined:'2026-06-08',sales:1420000,pv:1200000},
    {id:'choi3',name:'최유진',grade:'실버',sponsor:'lee22',status:'정지',joined:'2026-08-03',sales:1100000,pv:1050000},
    {id:'jung5',name:'정하늘',grade:'판매원',sponsor:'lee22',status:'정상',joined:'2026-10-15',sales:330000,pv:210000},
    {id:'han9',name:'한도윤',grade:'판매원',sponsor:'park7',status:'정상',joined:'2026-11-01',sales:150000,pv:105000},
    {id:'seo8',name:'서예준',grade:'판매원',sponsor:'yoon4',status:'정상',joined:'2026-09-12',sales:280000,pv:196000},
    {id:'kang2',name:'강민재',grade:'판매원',sponsor:'yoon4',status:'정상',joined:'2026-10-27',sales:330000,pv:231000},
  ],
  sellers: [
    {id:'S001',user:'greenfood',company:'그린푸드',ceo:'오정민',bizNo:'123-45-67890',phone:'02-111-2222',email:'green@example.com',cat:'식품',status:'승인',applied:'2026-09-01',decided:'2026-09-02',reason:''},
    {id:'S002',user:'healthplus',company:'헬스플러스',ceo:'문지호',bizNo:'234-56-78901',phone:'031-222-3333',email:'hp@example.com',cat:'건강',status:'승인',applied:'2026-09-15',decided:'2026-09-16',reason:''},
    {id:'S003',user:'cleanlife',company:'클린라이프',ceo:'배수아',bizNo:'345-67-89012',phone:'02-333-4444',email:'clean@example.com',cat:'생활',status:'승인대기',applied:'2026-11-25',decided:'',reason:''},
    {id:'S004',user:'beautyday',company:'뷰티데이',ceo:'신하린',bizNo:'456-78-90123',phone:'02-444-5555',email:'bd@example.com',cat:'뷰티',status:'승인대기',applied:'2026-11-26',decided:'',reason:''},
    {id:'S005',user:'fastmall',company:'패스트몰',ceo:'구태오',bizNo:'567-89-01234',phone:'02-555-6666',email:'fm@example.com',cat:'가전',status:'반려',applied:'2026-11-10',decided:'2026-11-11',reason:'통신판매업 신고증 누락'},
  ],
  products: [
    {no:101,seller:'S001',name:'유기농 배추김치 2kg',cat:'식품',price:24900,list:29000,stock:120,pv:20,status:'판매중',color:'#d9534f',img:'assets/products/p101.jpg'},
    {no:102,seller:'S001',name:'유기농 배추김치 5kg',cat:'식품',price:58900,list:65000,stock:80,pv:50,status:'판매중',color:'#c0392b',img:'assets/products/p102.jpg'},
    {no:103,seller:'S001',name:'국산 양갈비 패밀리 세트',cat:'식품',price:79800,list:89000,stock:0,pv:70,status:'품절',color:'#8e5b3c',img:'assets/products/p103.jpg'},
    {no:201,seller:'S002',name:'발 마사지기 프리미엄',cat:'건강',price:990000,list:1200000,stock:15,pv:900,status:'판매중',color:'#34495e',img:'assets/products/p201.jpg'},
    {no:202,seller:'S002',name:'꿀 스틱 30포 2세트',cat:'건강',price:44000,list:52000,stock:200,pv:40,status:'판매중',color:'#e0a800',img:'assets/products/p202.jpg'},
    {no:203,seller:'S002',name:'천일염 300시간 숙성 60포',cat:'건강',price:147000,list:150000,stock:60,pv:130,status:'판매중',color:'#2e86c1',img:'assets/products/p203.jpg'},
    {no:204,seller:'S002',name:'수면 안대',cat:'생활',price:19900,list:25000,stock:300,pv:15,status:'숨김',color:'#5d6d7e',img:'assets/products/p204.jpg'},
    {no:205,seller:'S002',name:'미네랄 워터 500ml 30병',cat:'식품',price:55000,list:85000,stock:40,pv:45,status:'판매중',color:'#48c9b0',img:'assets/products/p205.jpg'},
  ],
  orders: [
    {no:'O-26112601',buyer:'kim01',items:[[201,1]],date:'2026-11-26',st:'결제완료',track:''},
    {no:'O-26112502',buyer:'lee22',items:[[101,2],[202,1]],date:'2026-11-25',st:'배송준비',track:''},
    {no:'O-26112003',buyer:'park7',items:[[203,1]],date:'2026-11-20',st:'배송중',track:'CJ 6012-3456-7890'},
    {no:'O-26111504',buyer:'kim01',items:[[102,1]],date:'2026-11-15',st:'배송완료',track:'CJ 6012-1111-2222'},
    {no:'O-26111005',buyer:'yoon4',items:[[205,2]],date:'2026-11-10',st:'구매확정',track:'한진 5100-2233'},
  ],
  bonuses: [
    {date:'2026-11-26',type:'직추천 수당',from:'yoon4 구매 확정',amt:7000,st:'예상'},
    {date:'2026-11-26',type:'직추천 수당',from:'lee22 구매 확정',amt:12300,st:'적립'},
    {date:'2026-11-26',type:'바이너리 매칭',from:'소실적 88,000 PV',amt:4400,st:'적립'},
    {date:'2026-11-26',type:'롤업 수당',from:'1~7대',amt:900,st:'적립'},
    {date:'2026-11-25',type:'직급 보너스',from:'골드 지분 1',amt:240,st:'적립'},
    {date:'2026-11-25',type:'직추천 수당',from:'park7 구매 확정',amt:5300,st:'적립'},
  ],
  withdrawals: [
    {no:'W-0104',who:'kim01',amt:100000,fee:3300,bank:'국민 ***-7890',date:'2026-11-26',st:'신청'},
    {no:'W-0103',who:'lee22',amt:50000,fee:1650,bank:'신한 ***-1234',date:'2026-11-26',st:'신청'},
    {no:'W-0102',who:'jung5',amt:30000,fee:990,bank:'-',date:'2026-11-26',st:'보류'},
    {no:'W-0098',who:'kim01',amt:150000,fee:4950,bank:'국민 ***-7890',date:'2026-11-24',st:'출금완료'},
  ],
  settlements: [
    {period:'2026-11 1차 (11/01~11/15)',seller:'S001',gross:1450000,rate:12,st:'지급완료'},
    {period:'2026-11 1차 (11/01~11/15)',seller:'S002',gross:3980000,rate:12,st:'지급완료'},
    {period:'2026-11 2차 (11/16~11/30)',seller:'S001',gross:620000,rate:12,st:'정산예정'},
    {period:'2026-11 2차 (11/16~11/30)',seller:'S002',gross:2210000,rate:12,st:'정산예정'},
  ],
  notices: [
    {t:'12월 정산 일정 안내',d:'2026-11-25',to:'전체',body:'수당은 매일 00:30에 전날 구매 확정분으로 정산됩니다 (90% 출금 가능 · 10% 정산 대기). 월말 22:00 출금 가능 잔액은 자동 지급됩니다. 판매자 정산은 월 2회 진행됩니다.'},
    {t:'판매자 일괄 등록 양식 변경',d:'2026-11-20',to:'판매자',body:'일괄 등록 양식에 "배송비" 열이 추가되었습니다. 새 양식을 내려받아 사용해 주세요.'},
    {t:'개인정보 처리방침 변경',d:'2026-11-01',to:'전체',body:'변경된 방침은 12월 1일부터 적용됩니다.'},
  ],
  inquiries: [
    {t:'출금 처리 기간 문의',who:'lee22',to:'관리자',d:'2026-11-25',st:'답변대기',a:''},
    {t:'김치 배송일 문의',who:'park7',to:'S001',d:'2026-11-24',st:'답변대기',a:''},
    {t:'배송지 변경 요청',who:'kim01',to:'S002',d:'2026-11-21',st:'답변완료',a:'변경 처리했습니다.'},
  ],
  /* 파손 반품 보관 (2026-12-04 결정 C): 파손된 반품은 다시 팔지 않고 회사가 보관 → 판매자별로 모아서 반송 */
  damagedReturns: [
    {id:'DR-0002',orderNo:'O-26111812',productNo:202,seller:'S002',qty:1,reason:'포장 찢어짐 · 내용물 샘',cause:'포장 불량',date:'2026-11-28',st:'보관중'},
    {id:'DR-0001',orderNo:'O-26110411',productNo:101,seller:'S001',qty:1,reason:'용기 깨짐',cause:'배송 중 파손',date:'2026-11-06',st:'반송완료',returnedAt:'2026-11-13',returnTrack:'CJ대한통운 601200001111'},
  ],
};

/* ===== 대한민국 공휴일 (2026·2027, 대체공휴일 포함) =====
   발송 기한(결제일 + 영업일 3일, 주말·공휴일 제외) 계산에 씁니다. 2026-12-04 결정 B.
   ※ 공휴일 목록은 매년 관리자 확인 필요 (임시공휴일·선거일·법 개정 반영). 관리자 › 운영 설정에서 추가·삭제 */
const HOLIDAYS_DEFAULT = [
  ['2026-01-01','신정'], ['2026-02-16','설날 연휴'], ['2026-02-17','설날'], ['2026-02-18','설날 연휴'],
  ['2026-03-01','삼일절'], ['2026-03-02','삼일절 대체공휴일'], ['2026-05-05','어린이날'], ['2026-05-24','부처님오신날'], ['2026-05-25','부처님오신날 대체공휴일'],
  ['2026-06-03','제9회 전국동시지방선거'], ['2026-06-06','현충일'], ['2026-08-15','광복절'], ['2026-08-17','광복절 대체공휴일'],
  ['2026-09-24','추석 연휴'], ['2026-09-25','추석'], ['2026-09-26','추석 연휴'], ['2026-10-03','개천절'], ['2026-10-05','개천절 대체공휴일'], ['2026-10-09','한글날'], ['2026-12-25','성탄절'],
  ['2027-01-01','신정'], ['2027-02-06','설날 연휴'], ['2027-02-07','설날'], ['2027-02-08','설날 연휴'], ['2027-02-09','설날 대체공휴일'],
  ['2027-03-01','삼일절'], ['2027-05-05','어린이날'], ['2027-05-13','부처님오신날'], ['2027-06-06','현충일'], ['2027-08-15','광복절'], ['2027-08-16','광복절 대체공휴일'],
  ['2027-09-14','추석 연휴'], ['2027-09-15','추석'], ['2027-09-16','추석 연휴'], ['2027-10-03','개천절'], ['2027-10-04','개천절 대체공휴일'], ['2027-10-09','한글날'], ['2027-10-11','한글날 대체공휴일'],
  ['2027-12-25','성탄절'], ['2027-12-27','성탄절 대체공휴일'],
].map(([d, n]) => ({d, n}));
/* 운영 설정 기본값. priceCap = 상품 1개 판매가 상한(원, 부가세 포함) — 관리자 지정, 기본 200만 원 (2026-12-04 결정 A) */
const SETTINGS_DEFAULT = {commission:12, wFee:3.3, wMin:10000, approve:'수동 승인', productReview:'바로 판매', priceCap:2000000};
SEED.settings = Object.assign({}, SETTINGS_DEFAULT, {holidays: HOLIDAYS_DEFAULT.map(h => ({...h}))});

/* PV = 공급가(판매가 ÷ 1.1, 부가세 제외) × 70% (기준서 v1.0 제2조, 시스템 자동 계산) */
/* 판매 방식(관리자 설정): 그린푸드 = 위탁, 헬스플러스 = 직매입, 미네랄 워터 = 중개(오픈마켓) 예시 */
SEED.products.forEach(p => {
  p.mode = p.no === 205 ? 'MARKETPLACE' : p.seller === 'S001' ? 'CONSIGN' : 'DIRECT_BUY';
  p.pv = p.mode === 'MARKETPLACE' ? 0 : Math.floor(p.price / 1.1 * 0.7);
  p.pointOk = p.mode !== 'MARKETPLACE';
});
const MODE = {DIRECT_BUY:'직매입', CONSIGN:'위탁 판매', MARKETPLACE:'중개(오픈마켓)'};

/* ===== 시안용 저장소 =====
   판매자 신청 → 관리자 승인 흐름을 화면끼리 이어서 보여 주려고 브라우저 저장소(localStorage)를 씁니다.
   실제 서비스에서는 서버 DB가 이 역할을 합니다. */
const KEY = 'segebank-mock-v5';
const WN = 'SGB5:';
/* ===== 공유 모드 (공유 데모 서버로 열었을 때만) =====
   demo-server 로 열면 데이터를 서버(PostgreSQL)에 저장해 접속한 모든 사람이 같은 데이터를 봅니다.
   정적 파일(내 컴퓨터·nginx·claude.ai 데모)로 열면 /api 가 없으므로 지금처럼 이 브라우저에만 저장합니다. */
const SV = (() => {
  const sv = {on: false, room: 'main', version: 0, base: null, inflight: false, dirty: false, online: 0,
    client: Math.random().toString(36).slice(2, 12).padEnd(8, '0')};
  if (!/^https?:$/.test(location.protocol) || window.claude) return sv;
  try {
    const q = new URLSearchParams(location.search).get('room');
    if (q && /^[a-z0-9-]{1,32}$/.test(q.toLowerCase())) { sv.room = q.toLowerCase(); try { localStorage.setItem('sgb-room', sv.room); } catch (e) {} }
    else { try { const r = localStorage.getItem('sgb-room'); if (r && /^[a-z0-9-]{1,32}$/.test(r)) sv.room = r; } catch (e) {} }
    const x = new XMLHttpRequest(); /* 첫 화면을 그리기 전에 데이터가 있어야 하므로 동기 요청 */
    x.open('GET', `/api/state?room=${sv.room}&client=${sv.client}`, false); x.send();
    if (x.status !== 200) return sv;
    const r = JSON.parse(x.responseText);
    if (!r || r.sgbServer !== true) return sv;
    Object.assign(sv, {on: true, version: r.version, online: r.online, doc: r.doc});
    sv.base = r.doc ? JSON.parse(JSON.stringify(r.doc)) : null;
  } catch (e) { sv.on = false; }
  return sv;
})();

const sgbCanon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, q) => (o[q] = x[q], o), {}) : x);
/* 3-way 병합 (demo-server/merge.mjs 와 같은 코드. 한쪽을 고치면 다른 쪽도 고치세요) */
function sgbMerge(base, mine, theirs) {
  const S = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, q) => (o[q] = x[q], o), {}) : x); /* 칸 순서와 무관하게 비교 */
  const eq = (a, b) => a === b || S(a) === S(b);
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const merge = (b, m, t) => {
    if (eq(m, b)) return t;
    if (eq(t, b) || eq(m, t)) return m;
    if (isObj(m) && isObj(t)) {
      const bo = isObj(b) ? b : {}, out = {};
      for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) {
        const v = merge(bo[k], m[k], t[k]);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (Array.isArray(m) && Array.isArray(t)) {
      const ba = Array.isArray(b) ? b : [];
      const all = [...ba, ...m, ...t];
      const key = ['id', 'no'].find(k => all.length && all.every(x => isObj(x) && x[k] != null));
      if (key) {
        const idx = a => new Map(a.map(x => [S(x[key]), x]));
        const B = idx(ba), M = idx(m), T = idx(t);
        const out = [];
        for (const [k, tv] of T) if (!M.has(k) && !B.has(k)) out.push(tv);
        for (const [k, mv] of M) out.push(B.has(k) || T.has(k) ? merge(B.get(k), mv, T.get(k)) : mv);
        for (const [k, tv] of T) if (!M.has(k) && B.has(k) && !eq(tv, B.get(k))) out.push(tv);
        return out.filter(v => v !== undefined);
      }
      const bs = new Set(ba.map(S)), ms = new Set(m.map(S));
      return [...t.filter(x => !bs.has(S(x)) && !ms.has(S(x))), ...m];
    }
    return m;
  };
  return merge(base, mine, theirs);
}

const DB = (() => {
  let data = SV.on ? SV.doc : null;
  if (!SV.on) try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { data = null; }
  /* 브라우저 저장소가 막힌 화면(일부 미리보기·보안 설정)에서도 화면을 옮겨 다닐 때 데이터가 유지되도록 창 이름(window.name)에 함께 보관 */
  if (!data && !SV.on) { try { if ((window.name || '').startsWith(WN)) data = JSON.parse(window.name.slice(WN.length)); } catch (e) { data = null; } }
  if (!data) data = JSON.parse(JSON.stringify(SEED));
  /* 후원(바이너리) 배치: 회원별 좌(L)·우(R) 자리. 오피스 바이너리 조직도와 같은 예시 (2026-12-04) */
  if (!data.binary) data.binary = JSON.parse(JSON.stringify(SEED.binary));
  /* 예전에 저장된 데모 데이터에도 기본 상품 사진을 채움 (직접 올린 사진은 그대로 둠) */
  (data.products || []).forEach(p => { const s = SEED.products.find(x => x.no === p.no); if (s && s.img && !p.img) p.img = s.img; });
  /* 예전에 저장된 데이터 보완: 운영 설정(판매가 상한·공휴일), 파손 반품 보관 목록 */
  data.settings = Object.assign({}, SETTINGS_DEFAULT, data.settings || {});
  if (!(+data.settings.priceCap > 0)) data.settings.priceCap = SETTINGS_DEFAULT.priceCap;
  if (!Array.isArray(data.settings.holidays)) data.settings.holidays = HOLIDAYS_DEFAULT.map(h => ({...h}));
  if (!Array.isArray(data.damagedReturns)) data.damagedReturns = JSON.parse(JSON.stringify(SEED.damagedReturns));
  return data;
})();
/* 서버에서 받은 데이터로 화면의 DB 를 바꿔 끼움 (DB 는 const 라서 내용만 교체) */
function svReplace(doc){
  Object.keys(DB).forEach(k => delete DB[k]);
  Object.assign(DB, JSON.parse(JSON.stringify(doc)));
}
function svPush(){
  if (SV.inflight) { SV.dirty = true; return; }
  SV.inflight = true; SV.dirty = false;
  const sent = JSON.parse(JSON.stringify(DB));
  fetch(`/api/state?room=${SV.room}&client=${SV.client}`, {method: 'PUT', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({base: SV.version, doc: sent, who: (document.title || '').slice(0, 40)})})
    .then(r => r.ok ? r.json() : r.json().then(j => Promise.reject(new Error(j.error || r.status))))
    .then(r => {
      const cur = JSON.parse(JSON.stringify(DB));
      /* 보내는 동안 또 고쳤으면, 그 변경을 서버 결과 위에 다시 얹음 */
      const next = SV.dirty ? sgbMerge(sent, cur, r.doc) : r.doc;
      SV.version = r.version; SV.base = r.doc;
      if (sgbCanon(next) !== sgbCanon(cur)) { svReplace(next); svNotify(r.conflict ? '다른 사람의 변경과 합쳤습니다' : ''); }
    })
    .catch(e => { if (typeof toast === 'function') toast('서버에 저장하지 못했습니다: ' + e.message); })
    .finally(() => { SV.inflight = false; if (SV.dirty) svPush(); });
}
/* 다른 사람이 바꾼 내용이 들어오면: 입력 중이 아니면 화면을 바로 다시 그리고, 입력 중이면 알림만 */
function svNotify(msg){
  const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  if (!typing && typeof window.rerender === 'function') { try { window.rerender(); } catch (e) {} if (msg && typeof toast === 'function') toast(msg); return; }
  let b = document.getElementById('svBar');
  if (!b) {
    b = document.createElement('div'); b.id = 'svBar'; b.setAttribute('role', 'status');
    b.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:9999;background:#111827;color:#fff;padding:10px 14px;border-radius:14px;font-size:14px;display:flex;gap:10px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:calc(100vw - 32px)';
    document.body.appendChild(b);
  }
  b.innerHTML = '<span>다른 사람이 내용을 바꿨습니다</span><button type="button" style="background:#fff;color:#111827;border:0;border-radius:10px;padding:6px 10px;font-weight:700">새로 보기</button>';
  b.querySelector('button').onclick = () => { b.remove(); if (typeof window.rerender === 'function') window.rerender(); else location.reload(); };
}
/* 공유 모드 표시와 4초마다 새 변경 확인 */
if (SV.on) {
  const badge = () => {
    let el = document.getElementById('svBadge');
    if (!el) { el = document.createElement('div'); el.id = 'svBadge'; el.title = '공유 데모: 같은 방에 접속한 사람은 같은 데이터를 봅니다';
      el.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9998;background:rgba(17,24,39,.82);color:#fff;font-size:12px;padding:5px 10px;border-radius:999px;pointer-events:none';
      document.body.appendChild(el); }
    el.textContent = `공유 모드 · 방 ${SV.room} · 접속 ${Math.max(1, SV.online)}`;
  };
  document.addEventListener('DOMContentLoaded', badge); if (document.body) badge();
  setInterval(() => {
    if (document.hidden || SV.inflight) return;
    fetch(`/api/version?room=${SV.room}&client=${SV.client}`).then(r => r.json()).then(v => {
      SV.online = v.online; badge();
      if (v.version === SV.version || SV.inflight) return;
      return fetch(`/api/state?room=${SV.room}&client=${SV.client}`).then(r => r.json()).then(r => {
        if (SV.inflight || r.version === SV.version) return;
        SV.version = r.version; SV.base = r.doc;
        if (!r.doc) { location.reload(); return; } /* 누군가 초기화함 */
        if (sgbCanon(r.doc) !== sgbCanon(DB)) { svReplace(r.doc); svNotify(''); }
      });
    }).catch(() => {});
  }, 4000);
}

/* 방에 아직 데이터가 없으면 예시 데이터를 서버에 올려 둠 */
if (SV.on && !SV.doc) setTimeout(() => svPush(), 0);

function save(){
  if (SV.on) { svPush(); return true; }
  const json = JSON.stringify(DB);
  try { window.name = WN + json; } catch (e) {}
  try { localStorage.setItem(KEY, json); return true; }
  catch (e) {
    const full = e && (e.name === 'QuotaExceededError' || e.code === 22);
    if (full && typeof toast === 'function') toast('저장 공간이 가득 찼습니다. 사진 수를 줄이거나 [데모 초기화]를 눌러 주세요');
    return !full; /* 저장소가 막힌 경우엔 창 이름에 보관했으므로 계속 진행 */
  }
}

/* ===== 사진 올리기: 고른 사진을 줄여서(가로·세로 최대 max px, JPEG) 데이터 주소로 돌려줌 ===== */
function readImage(file, max = 800){
  return new Promise((ok, fail) => {
    if (!file) return fail(new Error('파일 없음'));
    if (!/^image\//.test(file.type)) return fail(new Error('사진 파일(JPG·PNG·GIF·WEBP)만 올릴 수 있습니다'));
    if (file.size > 20 * 1024 * 1024) return fail(new Error('사진은 20MB 이하만 올릴 수 있습니다'));
    const r = new FileReader();
    r.onerror = () => fail(new Error('사진을 읽지 못했습니다'));
    r.onload = () => { const im = new Image(); im.onerror = () => fail(new Error('열 수 없는 사진입니다'));
      im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.82)); };
      im.src = r.result; };
    r.readAsDataURL(file);
  });
}
/* ===== 공유 사진 (데모 사이트에서만 동작) =====
   사진 파일은 사이트 공용 저장소(assets)에, "어느 상품의 사진인지"는 공용 데이터(db)의 photos/p{상품번호} 문서에 저장.
   공용 저장소를 쓸 수 없는 화면(내 컴퓨터에서 연 HTML 등)에서는 지금처럼 이 브라우저에만 저장. */
const SHARED = {db: null, assets: null, ready: false};
const ASSET_ID = /^[0-9a-f]{32}$/;
function dataUrlToBlob(u){ const i = u.indexOf(','); const type = u.slice(5, u.indexOf(';')); const bin = atob(u.slice(i + 1)); const a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k); return new Blob([a], {type}); }
/* 사진 한 장을 공유 저장하고 화면에 쓸 주소를 돌려줌 (실패하면 원래 데이터 주소) */
async function sharePhoto(key, dataUrl){
  if (!SHARED.assets || !SHARED.db) return dataUrl;
  try {
    const r = await SHARED.assets.upload(dataUrlToBlob(dataUrl), {type: 'image/jpeg'});
    await SHARED.db.collection('photos').doc(key).set({asset: r.id, at: Date.now()});
    return '/_blob/' + r.id;
  } catch (e) { toast('공유 저장을 하지 못해 이 브라우저에만 저장했습니다'); return dataUrl; }
}
function applySharedPhoto(key, url){
  const m = /^p(\d{1,9})$/.exec(key); if (!m) return false;
  const p = DB.products.find(x => x.no === +m[1]);
  if (!p || p.img === url) return false;
  p.img = url; return true;
}
(async () => {
  if (!window.claude || typeof window.claude.use !== 'function') return;
  const [db, assets] = await Promise.all([window.claude.use('db').catch(() => null), window.claude.use('assets').catch(() => null)]);
  SHARED.db = db; SHARED.assets = assets; SHARED.ready = true;
  document.dispatchEvent(new Event('shared-ready'));
  if (!db) return;
  db.collection('photos').onSnapshot(snap => {
    let changed = false;
    snap.docs.forEach(d => { const v = d.data() || {}; if (typeof v.asset === 'string' && ASSET_ID.test(v.asset) && applySharedPhoto(d.id, '/_blob/' + v.asset)) changed = true; });
    SHARED.photos = snap.docs.map(d => ({key: d.id, v: d.data() || {}})).filter(x => typeof x.v.asset === 'string' && ASSET_ID.test(x.v.asset));
    if (changed) save();
    document.dispatchEvent(new Event('shared-photos'));
    if (changed && typeof window.rerender === 'function') window.rerender();
  }, () => {});
})();

/* 여러 장 */
const readImages = (files, max, limit = 9) => Promise.all([...files].slice(0, limit).map(f => readImage(f, max)));
/* 사진 미리보기 묶음 */
const imgStrip = (arr, size = 72) => (arr || []).map(src => `<img src="${src}" alt="올린 사진" style="width:${size}px;height:${size}px;object-fit:cover;border-radius:8px;border:1px solid var(--line)">`).join('');
function resetDemo(){ if (SV.on) { fetch(`/api/reset?room=${SV.room}`, {method: 'POST'}).finally(() => location.reload()); return; } try { localStorage.removeItem(KEY); } catch (e) {} try { window.name = ''; } catch (e) {} location.reload(); }

/* ===== 도우미 ===== */
const won = n => Number(n).toLocaleString('ko-KR') + '원';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today = () => new Date().toISOString().slice(0, 10);
const productBy = no => DB.products.find(p => p.no === no);
const sellerBy = id => DB.sellers.find(s => s.id === id);
const orderTotal = o => o.items.reduce((s, [no, q]) => s + (productBy(no)?.price || 0) * q, 0);
/* 판매가 상한 (관리자 지정 값, 운영 설정 ADM-19) */
const priceCap = () => +(DB.settings && DB.settings.priceCap) || SETTINGS_DEFAULT.priceCap;

/* ===== 영업일 계산 (주말 + 공휴일 제외) =====
   날짜는 'YYYY-MM-DD' 문자열 또는 Date. 결과는 'YYYY-MM-DD' */
const ymdOf = d => typeof d === 'string' ? d.slice(0, 10) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateOf = v => { if (v instanceof Date) return new Date(v.getFullYear(), v.getMonth(), v.getDate()); const [y, m, d] = String(v).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const holidayList = () => (DB.settings && Array.isArray(DB.settings.holidays) ? DB.settings.holidays : HOLIDAYS_DEFAULT).slice().sort((a, b) => a.d < b.d ? -1 : 1);
const holidayOf = v => holidayList().find(h => h.d === ymdOf(v));
function isBizDay(v){ const t = dateOf(v); return t.getDay() !== 0 && t.getDay() !== 6 && !holidayOf(t); }
function addBizDays(v, n){ const t = dateOf(v); while (n > 0) { t.setDate(t.getDate() + 1); if (isBizDay(t)) n--; } return ymdOf(t); }

/* ===== 파손 반품 비용 부담 (2026-12-05 결정, 판매자 약관 제6조④) =====
   원칙 판매자 부담. 배송 중 파손은 판매자가 택배사에 청구(회사는 사진·보관 기록 제공). 직매입 상품은 회사가 판매자이므로 회사 부담.
   구매자 과실은 반품 거절 사유(승인하지 않음). 보관은 30일 무료, 반송 택배비는 판매자 부담(착불), 30일 지나도 안 받으면 폐기·처분. */
const DMG_CAUSES = ['배송 중 파손', '포장 불량'];
const DMG_KEEP_DAYS = 30;
function dmgBearer(d){
  const p = DB.products.find(x => x.no === d.productNo);
  if (p && p.mode === 'DIRECT_BUY') return '회사 (직매입)';
  return d.cause === '배송 중 파손' ? '판매자 (택배사에 청구)' : '판매자';
}
function dmgExpire(d){ const t = dateOf(d.date); t.setDate(t.getDate() + DMG_KEEP_DAYS); return ymdOf(t); }
function dmgDaysLeft(d){ return Math.round((dateOf(dmgExpire(d)) - dateOf(today())) / 86400000); }
/* 시작일 다음 날 ~ 끝 날 사이의 평일 공휴일 (발송 기한 옆 "공휴일 제외" 안내용) */
function holidaysBetween(from, to){ const a = ymdOf(from), b = ymdOf(to); return holidayList().filter(h => h.d > a && h.d <= b && ![0, 6].includes(dateOf(h.d).getDay())); }

const orderTitle = o => { const p = productBy(o.items[0][0]); return (p ? p.name : '상품') + (o.items.length > 1 ? ` 외 ${o.items.length - 1}건` : ''); };

const BADGE = {
  정상:'ok',지급완료:'ok',승인:'ok',배송완료:'ok',구매확정:'ok',답변완료:'ok',판매중:'ok',
  대기:'warn',승인대기:'warn',정산예정:'warn',지급예정:'warn',이월:'g',보류:'bad',출금가능:'ok',정산대기:'warn',신청:'warn',출금완료:'ok',적립:'ok',예상:'n',가능:'ok',불가:'g',적용중:'ok',이력:'g',답변대기:'warn',배송준비:'warn',
  결제완료:'n',배송중:'n',취소요청:'warn',반품요청:'warn',취소완료:'g',반품완료:'g',취소:'g',
  정지:'bad',반려:'bad',품절:'bad',판매중지:'bad',오류:'bad',
  숨김:'g',취소:'g',
  보관중:'warn',반송완료:'g',
};
const badge = s => `<span class="b ${BADGE[s] || 'n'}">${esc(s)}</span>`;
const table = (cols, rows, emptyMsg = '내역이 없습니다') => !rows.length ? `<div class="empty">${emptyMsg}</div>` :
  `<div class="tbl"><table><thead><tr>${cols.map(c => `<th class="${c[2] || ''}">${c[0]}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((r, i) => `<tr class="${r._err ? 'err' : ''}">${cols.map(c => `<td class="${c[2] || ''}">${c[1](r, i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const kpis = arr => `<div class="grid">${arr.map(([l, v]) => `<div class="card kpi"><div class="l">${l}</div><div class="v">${v}</div></div>`).join('')}</div>`;
const card = (h, body) => `<div class="card">${h ? `<h3>${h}</h3>` : ''}${body}</div>`;
const thumb = (p, cls = '') => p.img ? `<div class="thumb ${cls}" style="background:#eef0f4"><img src="${p.img}" alt="${esc(p.name)}"></div>` : `<div class="thumb ${cls}" style="background:${p.color || '#8a96a8'}">${esc(p.name[0])}</div>`;
const periodBar = (extra = '') => `<div class="bar"><input type="date" value="2026-11-01"><input type="date" value="${today()}">${extra}<button>조회</button></div>`;

function toast(msg){
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.style.display = 'block';
  clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', 2000);
}

/* 간단한 입력 창: fields = [{name,label,type,value}] → onOk(values) */
function modal(title, fields, onOk, okLabel = '확인'){
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal"><h3>${title}</h3>${fields.map(f => `<div class="field"><label>${f.label}</label>${
    f.type === 'textarea' ? `<textarea rows="3" name="${f.name}">${esc(f.value || '')}</textarea>` : `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value || '')}">`}</div>`).join('')}
    <div style="display:flex;gap:8px;justify-content:flex-end"><button class="ghost" data-x>취소</button><button data-ok>${okLabel}</button></div></div>`;
  document.body.appendChild(bg);
  bg.querySelector('[data-x]').onclick = () => bg.remove();
  bg.querySelector('[data-ok]').onclick = () => {
    const v = {}; bg.querySelectorAll('[name]').forEach(el => v[el.name] = el.value.trim());
    if (onOk(v) !== false) bg.remove();
  };
  const first = bg.querySelector('[name]'); if (first) first.focus();
}

/* 조직도 */
/* 이름 가림: 이서연 → 이*연, 김수 → 김*, 남궁민수 → 남**수 (판매원 약관 제11조 · 공통 4-3) */
const maskName = n => { const a = [...String(n ?? '')]; return a.length < 2 ? a.join('') : a.length === 2 ? a[0] + '*' : a[0] + '*'.repeat(a.length - 2) + a[a.length - 1]; };
/* opt = {mask:true, self:'kim01'} → self 외 회원 이름 가림 (오피스용). 관리자는 opt 없이 실명 */
const shownName = (k, opt = {}) => opt.mask && k.id !== opt.self ? maskName(k.name) : k.name;
const nodeHtml = (k, opt = {}) => `<span class="node g-${k.grade}${k.status === '정지' ? ' stop' : ''}"><b>${esc(shownName(k, opt))}</b><small>${k.id} · ${k.grade}${k.status === '정지' ? ' · 정지' : ''}</small></span>`;
function tree(root, opt = {}){
  const kids = DB.members.filter(m => m.sponsor === root);
  return kids.length ? `<ul>${kids.map(k => `<li>${nodeHtml(k, opt)}${tree(k.id, opt)}</li>`).join('')}</ul>` : '';
}
const renderTree = (id, opt = {}) => { const m = DB.members.find(x => x.id === id); return `<ul><li>${nodeHtml(m, opt)}${tree(id, opt)}</li></ul>`; };
function centerTrees(){ document.querySelectorAll('.tree').forEach(t => t.scrollLeft = (t.scrollWidth - t.clientWidth) / 2); }

/* ===== 사이드 메뉴형 앱 (오피스, 판매자센터, 관리자 공통) =====
   cfg = { brand, sub, role, menus: [ ['그룹명', { key: ['제목', 화면함수] }] ], guard?: () => 화면HTML | null } */
function sideApp(cfg){
  document.body.innerHTML = `
    <nav class="side" id="side"></nav>
    <main class="main">
      <div class="top">
        <div style="display:flex;gap:10px;align-items:center"><button class="ghost menu-btn" onclick="side.classList.toggle('open')">☰</button><h1 id="title"></h1></div>
        <div style="display:flex;gap:8px;align-items:center"><span class="mock">시안 · 샘플 데이터</span><button class="ghost sm" onclick="resetDemo()">데모 초기화</button></div>
      </div>
      <div id="view"></div>
    </main>`;
  const flat = {}; cfg.menus.forEach(([, m]) => Object.assign(flat, m));
  function render(){
    const page = location.hash.slice(1).split('/')[0];
    const guard = cfg.guard ? cfg.guard() : null;
    const key = flat[page] ? page : Object.keys(flat)[0];
    const side = document.getElementById('side');
    side.innerHTML = `<div class="logo">소개뱅크 <span>${cfg.brand}</span></div><div class="role">${cfg.role()}</div>`
      + (guard ? '' : cfg.menus.map(([g, m]) => `<div class="grp">${g}</div>` + Object.entries(m).map(([k, [t]]) => `<a href="#${k}" class="${k === key ? 'on' : ''}">${t}</a>`).join('')).join(''))
      + `<a class="home" href="index.html">← 시안 전체 화면 목록</a>`;
    side.classList.remove('open');
    document.getElementById('title').textContent = guard ? guard.title : flat[key][0];
    document.getElementById('view').innerHTML = guard ? guard.html : flat[key][1]();
    centerTrees();
    window.scrollTo(0, 0);
  }
  window.rerender = render;
  window.addEventListener('hashchange', render); render();
}
