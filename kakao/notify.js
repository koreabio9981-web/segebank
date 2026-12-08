// 솔라피(SOLAPI) 알림톡 발송 모듈
// 사용법:
//   const { sendAlimtalk } = require('./kakao/notify');
//   await sendAlimtalk('ORDER_COMPLETE', '010-1234-5678', { 이름: '홍길동', 주문번호: 'A001', 금액: '15,000' });
//
// 반환값: { ok, groupId, error }  — 발송 실패해도 예외를 던지지 않으므로
//          주문·결제 같은 본 업무가 알림 실패 때문에 멈추지 않습니다.

const { SolapiMessageService } = require('solapi');
const TEMPLATES = require('./templates');

const REQUIRED_ENV = ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET', 'KAKAO_PFID', 'SENDER_PHONE'];

let service = null;
function getService() {
  if (service) return service;
  const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`환경변수 누락: ${missing.join(', ')}`);
  service = new SolapiMessageService(process.env.SOLAPI_API_KEY, process.env.SOLAPI_API_SECRET);
  return service;
}

// 테스트에서 가짜 서비스를 끼워 넣을 때 사용
function _setService(s) {
  service = s;
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!/^01\d{8,9}$/.test(digits)) throw new Error(`휴대폰 번호 형식 오류: ${maskPhone(digits)}`);
  return digits;
}

// 로그에 전화번호 전체를 남기지 않기 위함: 01012345678 → 010****5678
function maskPhone(phone) {
  const d = String(phone || '');
  return d.length >= 8 ? d.slice(0, 3) + '****' + d.slice(-4) : '****';
}

function buildMessage(templateKey, phone, values) {
  const tpl = TEMPLATES[templateKey];
  if (!tpl) throw new Error(`알 수 없는 템플릿: ${templateKey}`);

  const templateId = process.env[tpl.templateIdEnv];
  if (!templateId) throw new Error(`환경변수 누락: ${tpl.templateIdEnv}`);

  const missing = tpl.variables.filter((name) => values[name] === undefined || values[name] === '');
  if (missing.length) throw new Error(`템플릿 변수 누락(${templateKey}): ${missing.join(', ')}`);

  const variables = {};
  for (const name of tpl.variables) variables[`#{${name}}`] = String(values[name]);

  return {
    to: normalizePhone(phone),
    from: String(process.env.SENDER_PHONE).replace(/\D/g, ''),
    text: tpl.fallback(values), // SMS 대체 발송 문구
    kakaoOptions: {
      pfId: process.env.KAKAO_PFID,
      templateId,
      variables,
      disableSms: process.env.KAKAO_DISABLE_SMS_FALLBACK === 'true',
    },
  };
}

async function sendAlimtalk(templateKey, phone, values = {}) {
  let message;
  try {
    message = buildMessage(templateKey, phone, values);
    const res = await getService().send(message);
    const groupId = res && res.groupInfo && res.groupInfo.groupId;
    const failed = (res && res.failedMessageList) || [];
    if (failed.length) {
      const reason = `${failed[0].statusCode} ${failed[0].statusMessage}`;
      console.error(`[kakao] 접수 실패 ${templateKey} → ${maskPhone(message.to)}: ${reason}`);
      return { ok: false, groupId, error: reason };
    }
    console.log(`[kakao] 접수 완료 ${templateKey} → ${maskPhone(message.to)} (group ${groupId})`);
    return { ok: true, groupId };
  } catch (err) {
    // MessageNotReceivedError: 모든 메시지가 접수 실패한 경우 SDK가 던지는 오류
    const reason = (err && err.message) || String(err);
    const to = message ? maskPhone(message.to) : '(번호 확인 전)';
    console.error(`[kakao] 발송 오류 ${templateKey} → ${to}: ${reason}`);
    return { ok: false, error: reason };
  }
}

module.exports = { sendAlimtalk, buildMessage, maskPhone, normalizePhone, _setService };
