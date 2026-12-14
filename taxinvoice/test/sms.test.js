'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const { createSolapiSender, createSmsFromEnv, buildSmsText, normalizePhone, parsePhones, API_URL } = require('../src/notify/sms');

const fixedNow = () => new Date('2026-12-14T00:00:00.000Z');
function fakeFetch(reply = { status: 200, body: { groupInfo: { _id: 'G1', count: { total: 1 } }, failedMessageList: [] } }) {
  const calls = [];
  const fn = async (url, opt) => {
    calls.push({ url, opt, body: JSON.parse(opt.body) });
    return { ok: reply.status < 400, status: reply.status, json: async () => reply.body };
  };
  return { fn, calls };
}

test('전화번호 정리와 검사', () => {
  assert.strictEqual(normalizePhone('010-1234-5678'), '01012345678');
  assert.strictEqual(normalizePhone('02 123 4567'), '021234567');
  assert.throws(() => normalizePhone('+821012345678'), /형식/);
  assert.throws(() => normalizePhone('1234'), /형식/);
  assert.deepStrictEqual(parsePhones('010-1111-2222, 01033334444'), ['01011112222', '01033334444']);
});

test('솔라피 인증 서명: SDK 와 같은 방식 HMAC-SHA256(secret, date+salt)', async () => {
  const f = fakeFetch();
  const s = createSolapiSender({ apiKey: 'KEY', apiSecret: 'SECRET', from: '02-123-4567', fetchFn: f.fn, now: fixedNow });
  const r = await s.send({ to: ['010-1234-5678'], text: '안녕하세요' });
  assert.deepStrictEqual(r, { groupId: 'G1', accepted: 1, failed: [], count: { total: 1 } });
  const c = f.calls[0];
  assert.strictEqual(c.url, API_URL);
  assert.strictEqual(c.url, 'https://api.solapi.com/messages/v4/send-many/fast');
  assert.strictEqual(c.opt.method, 'POST');
  const m = c.opt.headers.Authorization.match(/^HMAC-SHA256 apiKey=KEY, date=(\S+), salt=(\w{32}), signature=([0-9a-f]{64})$/);
  assert.ok(m, c.opt.headers.Authorization);
  assert.strictEqual(m[1], '2026-12-14T00:00:00.000Z');
  assert.strictEqual(m[3], crypto.createHmac('sha256', 'SECRET').update(m[1] + m[2]).digest('hex'));
  assert.deepStrictEqual(c.body, { messages: [{ to: '01012345678', from: '021234567', text: '안녕하세요' }], allowDuplicates: false });
});

test('오류 응답 처리', async () => {
  const mk = (reply) => createSolapiSender({ apiKey: 'K', apiSecret: 'S', from: '0212345678', fetchFn: fakeFetch(reply).fn });
  await assert.rejects(mk({ status: 401, body: { errorCode: 'InvalidAPIKey', errorMessage: '잘못된 키' } })
    .send({ to: '01012345678', text: 'x' }), /InvalidAPIKey: 잘못된 키/);
  await assert.rejects(mk({ status: 500, body: null }).send({ to: '01012345678', text: 'x' }), /HTTP 500/);
  const allFail = { status: 200, body: { groupInfo: { _id: 'G', count: {} }, failedMessageList: [
    { to: '01012345678', statusCode: '1062', statusMessage: '발신번호 미등록' }] } };
  await assert.rejects(mk(allFail).send({ to: '01012345678', text: 'x' }), /1062: 발신번호 미등록/);
  // 2명 중 1명 실패 → 오류 아님, 실패 목록 반환
  const r = await mk(allFail).send({ to: ['01012345678', '01099998888'], text: 'x' });
  assert.strictEqual(r.accepted, 1);
  assert.strictEqual(r.failed[0].statusCode, '1062');
  await assert.rejects(mk().send({ to: '01012345678', text: '  ' }), /내용/);
  assert.throws(() => createSolapiSender({ apiKey: 'K', from: '0212345678' }), /SOLAPI_API_SECRET/);
});

test('환경변수: 모두 없으면 꺼짐, 일부만 있으면 오류', () => {
  assert.strictEqual(createSmsFromEnv({}), null);
  assert.throws(() => createSmsFromEnv({ SOLAPI_API_KEY: 'k' }), /SOLAPI_API_SECRET, SOLAPI_FROM, NOTIFY_ADMIN_PHONES/);
  const s = createSmsFromEnv({ SOLAPI_API_KEY: 'k', SOLAPI_API_SECRET: 's', SOLAPI_FROM: '0212345678', NOTIFY_ADMIN_PHONES: '010-1111-2222' });
  assert.deepStrictEqual(s.adminPhones, ['01011112222']);
  assert.strictEqual(typeof s.sender.send, 'function');
});

test('문자 본문: 급한 순서, 8건 넘으면 "외 N건", 장문 한도 안', () => {
  const ev = (d, t) => ({ start_date: '2026-12-20', days_left: d, title: t });
  const many = Array.from({ length: 12 }, (_, i) => ev(i - 1, `일정${i}`.repeat(10)));
  const text = buildSmsText({ date: '2026-12-14', reminders: many });
  const lines = text.split('\n');
  assert.strictEqual(lines[0], '[세금계산서] 2026-12-14 일정 12건(지남 1)');
  assert.match(lines[1], /^- 1일지남 12-20 /);
  assert.strictEqual(lines.at(-1), '외 4건');
  assert.ok(Buffer.byteLength(text, 'utf8') < 2000);
});
