'use strict';
// 솔라피(SOLAPI) 문자 발송 — 공식 SDK(solapi 6.1.0) 소스에서 확인한 방식을 그대로 사용
//   주소: POST https://api.solapi.com/messages/v4/send-many/fast
//   인증: Authorization: HMAC-SHA256 apiKey=…, date=…, salt=…, signature=hex(HMAC_SHA256(secret, date + salt))
// SDK 는 의존 패키지가 많아 Node 내장 fetch 와 crypto 로 직접 호출합니다.
const crypto = require('crypto');

const API_URL = 'https://api.solapi.com/messages/v4/send-many/fast';
const PHONE_RE = /^0\d{8,10}$/;            // 하이픈 없는 국내 번호 (01012345678, 0212345678)

function normalizePhone(value) {
  const p = String(value || '').replace(/[\s-]/g, '');
  if (!PHONE_RE.test(p)) throw new Error(`전화번호 형식이 올바르지 않습니다: ${value}`);
  return p;
}

function parsePhones(value) {
  return String(value || '').split(',').map((s) => s.trim()).filter(Boolean).map(normalizePhone);
}

function authHeader(apiKey, apiSecret, date, salt) {
  const signature = crypto.createHmac('sha256', apiSecret).update(date + salt).digest('hex');
  return `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${signature}`;
}

/**
 * apiKey, apiSecret: 솔라피 콘솔 > 개발/연동 > API Key
 * from: 솔라피에 미리 등록한 발신번호
 * fetchFn: 시험용 교체 가능 (기본은 Node 내장 fetch)
 */
function createSolapiSender({ apiKey, apiSecret, from, fetchFn = globalThis.fetch, now = () => new Date(), timeoutMs = 15000 }) {
  if (!apiKey || !apiSecret) throw new Error('SOLAPI_API_KEY 와 SOLAPI_API_SECRET 이 필요합니다.');
  const sender = normalizePhone(from);

  // 받는 번호마다 같은 문장을 보냄. 접수 결과를 돌려주고, 전부 실패하면 오류
  async function send({ to, text }) {
    const phones = (Array.isArray(to) ? to : [to]).map(normalizePhone);
    if (!phones.length) throw new Error('받는 번호가 없습니다.');
    if (!text || !String(text).trim()) throw new Error('보낼 내용이 없습니다.');

    const date = now().toISOString();
    const salt = crypto.randomBytes(16).toString('hex');   // 32자
    const body = {
      // type 을 생략하면 솔라피가 길이에 따라 단문(SMS)/장문(LMS)을 자동 선택
      messages: phones.map((p) => ({ to: p, from: sender, text: String(text) })),
      allowDuplicates: false,
    };
    const res = await fetchFn(API_URL, {
      method: 'POST',
      headers: { Authorization: authHeader(apiKey, apiSecret, date, salt), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    let data = null;
    try { data = await res.json(); } catch { /* 본문 없음 */ }
    if (!res.ok || (data && data.errorCode)) {
      const msg = data && data.errorCode ? `${data.errorCode}: ${data.errorMessage}` : `HTTP ${res.status}`;
      throw new Error(`솔라피 발송 요청 실패 (${msg})`);
    }
    const failed = (data && data.failedMessageList) || [];
    const count = (data && data.groupInfo && data.groupInfo.count) || {};
    if (failed.length && failed.length >= phones.length) {
      const f = failed[0];
      throw new Error(`솔라피가 모든 문자를 거부했습니다 (${f.statusCode}: ${f.statusMessage})`);
    }
    return {
      groupId: data && data.groupInfo ? data.groupInfo._id : undefined,
      accepted: phones.length - failed.length,
      failed: failed.map((f) => ({ to: f.to, statusCode: f.statusCode, statusMessage: f.statusMessage })),
      count,
    };
  }

  return { send };
}

// 문자용 짧은 본문. 장문(LMS) 한도 2,000바이트 안에 들도록 최대 8건만 적고 나머지는 "외 N건"
function buildSmsText({ date, reminders, heading = '세금계산서', maxItems = 8 }) {
  const overdue = reminders.filter((r) => r.days_left < 0).length;
  const label = (d) => (d < 0 ? `${-d}일지남` : d === 0 ? '오늘' : `D-${d}`);
  const sorted = [...reminders].sort((a, b) => a.days_left - b.days_left);
  const lines = sorted.slice(0, maxItems).map((r) => `- ${label(r.days_left)} ${r.start_date.slice(5)} ${String(r.title).slice(0, 40)}`);
  if (sorted.length > maxItems) lines.push(`외 ${sorted.length - maxItems}건`);
  return [`[${heading}] ${date} 일정 ${reminders.length}건${overdue ? `(지남 ${overdue})` : ''}`, ...lines].join('\n');
}

// 환경변수 4개가 모두 있을 때만 문자 알림을 켬. 일부만 있으면 설정 실수이므로 오류
function createSmsFromEnv(env = process.env) {
  const keys = ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET', 'SOLAPI_FROM', 'NOTIFY_ADMIN_PHONES'];
  const set = keys.filter((k) => env[k]);
  if (!set.length) return null;
  if (set.length < keys.length) throw new Error(`문자 알림 설정이 덜 됐습니다. 빠진 값: ${keys.filter((k) => !env[k]).join(', ')}`);
  const adminPhones = parsePhones(env.NOTIFY_ADMIN_PHONES);
  if (!adminPhones.length) throw new Error('NOTIFY_ADMIN_PHONES 에 받는 번호가 없습니다.');
  return {
    sender: createSolapiSender({ apiKey: env.SOLAPI_API_KEY, apiSecret: env.SOLAPI_API_SECRET, from: env.SOLAPI_FROM }),
    adminPhones,
  };
}

module.exports = { createSolapiSender, createSmsFromEnv, buildSmsText, normalizePhone, parsePhones, authHeader, API_URL };
