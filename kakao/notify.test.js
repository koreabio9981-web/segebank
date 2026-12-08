// 실제 발송 없이 동작을 확인하는 테스트: node --test kakao/notify.test.js
const test = require('node:test');
const assert = require('node:assert');

Object.assign(process.env, {
  SOLAPI_API_KEY: 'k',
  SOLAPI_API_SECRET: 's',
  KAKAO_PFID: 'KA01PF_TEST',
  SENDER_PHONE: '02-1234-5678',
  KAKAO_TPL_ORDER_COMPLETE: 'KA01TP_ORDER',
});

const { sendAlimtalk, buildMessage, maskPhone, _setService } = require('./notify');

test('메시지 형식이 솔라피 규격에 맞게 만들어진다', () => {
  const m = buildMessage('ORDER_COMPLETE', '010-1234-5678', { 이름: '홍길동', 주문번호: 'A1', 금액: '15,000' });
  assert.strictEqual(m.to, '01012345678');
  assert.strictEqual(m.from, '0212345678');
  assert.strictEqual(m.kakaoOptions.templateId, 'KA01TP_ORDER');
  assert.deepStrictEqual(m.kakaoOptions.variables, { '#{이름}': '홍길동', '#{주문번호}': 'A1', '#{금액}': '15,000' });
  assert.strictEqual(m.kakaoOptions.disableSms, false);
  assert.match(m.text, /홍길동/);
});

test('변수가 빠지면 발송하지 않고 실패를 반환한다', async () => {
  let called = false;
  _setService({ send: async () => { called = true; } });
  const r = await sendAlimtalk('ORDER_COMPLETE', '01012345678', { 이름: '홍길동' });
  assert.strictEqual(r.ok, false);
  assert.match(r.error, /주문번호/);
  assert.strictEqual(called, false);
});

test('잘못된 번호는 거른다', async () => {
  const r = await sendAlimtalk('ORDER_COMPLETE', '1234', { 이름: 'a', 주문번호: 'b', 금액: 'c' });
  assert.strictEqual(r.ok, false);
});

test('정상 접수 시 groupId를 돌려준다', async () => {
  _setService({ send: async () => ({ failedMessageList: [], groupInfo: { groupId: 'G1' } }) });
  const r = await sendAlimtalk('ORDER_COMPLETE', '01012345678', { 이름: 'a', 주문번호: 'b', 금액: 'c' });
  assert.deepStrictEqual(r, { ok: true, groupId: 'G1' });
});

test('SDK 오류가 나도 예외를 던지지 않는다', async () => {
  _setService({ send: async () => { throw new Error('MessageNotReceivedError'); } });
  const r = await sendAlimtalk('ORDER_COMPLETE', '01012345678', { 이름: 'a', 주문번호: 'b', 금액: 'c' });
  assert.strictEqual(r.ok, false);
});

test('전화번호 가리기', () => {
  assert.strictEqual(maskPhone('01012345678'), '010****5678');
});
