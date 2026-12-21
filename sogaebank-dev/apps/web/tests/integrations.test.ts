// 외부 연동 가짜 구현 (INT-0) — DB 가 필요 없습니다
import { beforeEach, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/errors';
import { getFakeIntegrations, getIntegrations, integrationsMode, IntegrationError, mask, resetIntegrations } from '@/integrations';
import { createFakeIntegrations } from '@/integrations/fake';
import { SIGNATURE_HEADER } from '@/integrations/fake/payment';

const NOW = new Date('2026-12-10T03:00:00Z');
const f = createFakeIntegrations({ webhookSecret: 'test-secret', now: () => NOW });
beforeEach(() => f.reset());

/** ApiError 의 code 확인 */
async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ApiError) return e.code;
    throw e;
  }
  throw new Error('오류가 나야 합니다');
}

describe('PG', () => {
  it('준비 → 승인', async () => {
    const p = await f.payment.prepare({
      orderNo: 'O-1',
      amount: 30000,
      items: [
        { name: '비타민', amount: 20000 },
        { name: '오메가3', amount: 10000 },
      ],
    });
    expect(p).toMatchObject({ orderNo: 'O-1', amount: 30000, orderName: '비타민 외 1건' });
    // 결제창을 다시 열면 같은 키
    expect((await f.payment.prepare({ orderNo: 'O-1', amount: 30000 })).paymentKey).toBe(p.paymentKey);
    const a = await f.payment.confirm({ paymentKey: p.paymentKey, orderNo: 'O-1', amount: 30000 });
    expect(a).toMatchObject({ status: 'DONE', amount: 30000, approvedAt: NOW });
    // 승인 재시도는 같은 결과
    expect((await f.payment.confirm({ paymentKey: p.paymentKey, orderNo: 'O-1', amount: 30000 })).status).toBe('DONE');
    expect(await code(f.payment.prepare({ orderNo: 'O-1', amount: 30000 }))).toBe('ORDER_ALREADY_PREPARED');
  });

  it('금액이 다르면 승인 거부', async () => {
    const p = await f.payment.prepare({ orderNo: 'O-2', amount: 50000 });
    expect(await code(f.payment.confirm({ paymentKey: p.paymentKey, orderNo: 'O-2', amount: 100 }))).toBe('AMOUNT_MISMATCH');
    expect(f.payment.get(p.paymentKey)?.status).toBe('READY');
    expect(await code(f.payment.confirm({ paymentKey: p.paymentKey, orderNo: 'O-다른', amount: 50000 }))).toBe('PAYMENT_NOT_FOUND');
  });

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])('잘못된 금액 %s 거부', async (amount) => {
    expect(await code(f.payment.prepare({ orderNo: 'O-x', amount }))).toBe('INVALID_AMOUNT');
  });

  it('부분취소 두 번 → 남은 금액 초과 취소 거부 → 나머지 전부 취소', async () => {
    const p = await f.payment.prepare({ orderNo: 'O-3', amount: 30000 });
    expect(await code(f.payment.cancel({ paymentKey: p.paymentKey, amount: 1000, reason: '단순 변심' }))).toBe('PAYMENT_NOT_APPROVED');
    await f.payment.confirm({ paymentKey: p.paymentKey, orderNo: 'O-3', amount: 30000 });
    const c1 = await f.payment.cancel({ paymentKey: p.paymentKey, amount: 10000, reason: '판매자 A 상품 취소' });
    expect(c1).toMatchObject({ cancelledAmount: 10000, totalCancelled: 10000, balanceAmount: 20000, status: 'PARTIAL_CANCELED' });
    const c2 = await f.payment.cancel({ paymentKey: p.paymentKey, amount: 15000, reason: '판매자 B 상품 취소' });
    expect(c2).toMatchObject({ totalCancelled: 25000, balanceAmount: 5000, status: 'PARTIAL_CANCELED' });
    expect(await code(f.payment.cancel({ paymentKey: p.paymentKey, amount: 5001, reason: '초과' }))).toBe('CANCEL_AMOUNT_EXCEEDED');
    const c3 = await f.payment.cancel({ paymentKey: p.paymentKey, reason: '나머지' });
    expect(c3).toMatchObject({ cancelledAmount: 5000, balanceAmount: 0, status: 'CANCELED' });
    expect(await code(f.payment.cancel({ paymentKey: p.paymentKey, amount: 1, reason: '또' }))).toBe('ALREADY_CANCELED');
  });

  it('웹훅 서명 확인', async () => {
    const p = await f.payment.prepare({ orderNo: 'O-4', amount: 12000 });
    await f.payment.confirm({ paymentKey: p.paymentKey, orderNo: 'O-4', amount: 12000 });
    const { rawBody, headers } = f.payment.webhookFor(p.paymentKey);
    expect(f.payment.verifyWebhook(rawBody, headers)).toBe(true);
    // Headers 객체·대문자 이름도 됨
    expect(f.payment.verifyWebhook(rawBody, new Headers(headers))).toBe(true);
    expect(f.payment.verifyWebhook(rawBody, { [SIGNATURE_HEADER.toUpperCase()]: headers[SIGNATURE_HEADER] })).toBe(true);
    expect(f.payment.parseWebhook(rawBody)).toMatchObject({ type: 'PAYMENT_DONE', orderNo: 'O-4', amount: 12000, balanceAmount: 12000 });
    // 내용 변조 · 서명 없음 · 다른 키로 서명
    expect(f.payment.verifyWebhook(rawBody.replace('12000', '1200'), headers)).toBe(false);
    expect(f.payment.verifyWebhook(rawBody, {})).toBe(false);
    expect(f.payment.verifyWebhook(rawBody, { [SIGNATURE_HEADER]: 'zz' })).toBe(false);
    const other = createFakeIntegrations({ webhookSecret: 'other' });
    expect(f.payment.verifyWebhook(rawBody, { [SIGNATURE_HEADER]: other.payment.sign(rawBody) })).toBe(false);
    expect(() => f.payment.parseWebhook('{"type":"X"}')).toThrow(ApiError);
    expect(() => f.payment.parseWebhook('not json')).toThrow(ApiError);
  });
});

describe('본인확인', () => {
  const who = { name: '홍길동', phone: '010-1234-5678', birth: '19900101' };

  it('같은 사람은 같은 CI, 다른 사람은 다른 CI', async () => {
    const r1 = await f.identity.result((await f.identity.start(who)).requestId, '123456');
    const r2 = await f.identity.result((await f.identity.start({ ...who, phone: '01012345678' })).requestId, '123456');
    expect(r1.ci).toHaveLength(88);
    expect(r1.di).toHaveLength(64);
    expect(r2.ci).toBe(r1.ci);
    expect(r2.di).toBe(r1.di);
    expect(r1).toMatchObject({ name: '홍길동', phone: '01012345678', birth: '19900101', isAdult: true });
    const r3 = await f.identity.result((await f.identity.start({ ...who, name: '김철수' })).requestId, '123456');
    expect(r3.ci).not.toBe(r1.ci);
  });

  it('인증번호 틀림 · 한 번 쓴 요청 재사용 불가 · 미성년', async () => {
    const { requestId } = await f.identity.start(who);
    expect(await code(f.identity.result(requestId, '000000'))).toBe('IDENTITY_CODE_MISMATCH');
    await f.identity.result(requestId, '123456');
    expect(await code(f.identity.result(requestId, '123456'))).toBe('IDENTITY_REQUEST_NOT_FOUND');
    const kid = await f.identity.start({ ...who, birth: '20100101' });
    expect((await f.identity.result(kid.requestId, '123456')).isAdult).toBe(false);
    expect(await code(f.identity.start({ ...who, birth: '19901301' }))).toBe('INVALID_BIRTH');
    expect(await code(f.identity.start({ ...who, phone: '02-123-4567' }))).toBe('INVALID_PHONE');
  });
});

describe('알림톡·문자', () => {
  it('정상 발송', async () => {
    const r = await f.message.send({ to: '010-1111-2222', template: 'ORDER_PAID', vars: { orderNo: 'O-1' }, channel: 'ALIMTALK' });
    expect(r).toMatchObject({ status: 'SENT', channel: 'ALIMTALK', sentAt: NOW });
  });

  it('알림톡 실패 → 문자로 대체 발송(FALLBACK) 기록', async () => {
    f.message.setFailure({ alimtalk: true });
    const r = await f.message.send({
      to: '01011112222',
      template: 'RULE_CHANGE_NOTICE',
      vars: { date: '2027-03-01' },
      channel: 'ALIMTALK',
    });
    expect(r).toMatchObject({ status: 'FALLBACK', channel: 'SMS' });
    expect(r.error).toContain('알림톡');
    const [e] = f.message.outbox('010-1111-2222');
    expect(e?.attempts.map((a) => [a.channel, a.ok])).toEqual([
      ['ALIMTALK', false],
      ['SMS', true],
    ]);
    // 둘 다 실패하면 FAILED (예외 없이 기록)
    f.message.setFailure({ sms: true });
    expect((await f.message.send({ to: '01011112222', template: 'T', vars: {}, channel: 'ALIMTALK' })).status).toBe('FAILED');
    expect(f.message.outbox()).toHaveLength(2);
  });
});

describe('공제조합', () => {
  const input = { orderNo: 'O-9', amount: 30000, buyer: { name: '홍길동', phone: '01012345678' } };

  it('실패 흉내 → 재시도하면 발급, 같은 주문은 같은 번호, 해지', async () => {
    f.mutualAid.failNext(2);
    for (let i = 0; i < 2; i++) {
      const e = await f.mutualAid.issue(input).catch((x: unknown) => x);
      expect(e).toBeInstanceOf(IntegrationError);
      expect(e).toMatchObject({ code: 'MUTUAL_AID_FAILED', retryable: true, status: 502 });
    }
    const { mutualAidNo } = await f.mutualAid.issue(input);
    expect(mutualAidNo).toMatch(/^FMA\d{9}$/);
    expect((await f.mutualAid.issue(input)).mutualAidNo).toBe(mutualAidNo);
    expect(f.mutualAid.calls.issue).toBe(4);
    const c = await f.mutualAid.cancel(mutualAidNo);
    expect(c.cancelledAt).toEqual(NOW);
    expect(await code(f.mutualAid.cancel('없는번호'))).toBe('MUTUAL_AID_NOT_FOUND');
  });

  it('계속 실패 모드', async () => {
    f.mutualAid.setFailAlways(true);
    for (let i = 0; i < 3; i++) expect(await code(f.mutualAid.issue(input))).toBe('MUTUAL_AID_FAILED');
    f.mutualAid.setFailAlways(false);
    await expect(f.mutualAid.issue(input)).resolves.toHaveProperty('mutualAidNo');
  });
});

describe('계좌 실명확인 + 대량 이체', () => {
  it('예금주 불일치 · 계좌 오류', async () => {
    f.banking.setHolder('국민', '123-456-7890', '홍길동');
    expect(await f.banking.verifyAccount({ bank: '국민', accountNo: '1234567890', holderName: '홍길동' })).toEqual({
      ok: true,
      holderName: '홍길동',
    });
    expect(await f.banking.verifyAccount({ bank: '국민', accountNo: '1234567890', holderName: '김철수' })).toEqual({
      ok: false,
      holderName: '홍길동',
      reason: '예금주 불일치',
    });
    expect(await f.banking.verifyAccount({ bank: '신한', accountNo: '110-222-0000', holderName: '홍길동' })).toMatchObject({
      ok: false,
      reason: '계좌 오류',
    });
  });

  it('한 건 실패해도 나머지 이체, 같은 건은 두 번 이체 안 함', async () => {
    const items = [
      { id: 'P-1', bank: '국민', accountNo: '123-456-7890', holder: '홍길동', amount: 96700 },
      { id: 'P-2', bank: '신한', accountNo: '110-222-0000', holder: '김철수', amount: 50000 },
      { id: 'P-3', bank: '우리', accountNo: '1002-333-4444', holder: '이영희', amount: 12000 },
    ];
    const { results } = await f.banking.transferBatch(items);
    expect(results.map((r) => [r.id, r.status, r.reason])).toEqual([
      ['P-1', 'PAID', undefined],
      ['P-2', 'FAILED', '계좌 오류'],
      ['P-3', 'PAID', undefined],
    ]);
    const again = await f.banking.transferBatch([items[0]!]);
    expect(again.results[0]?.status).toBe('PAID');
    expect(f.banking.transfers()).toHaveLength(2);
    expect(await code(f.banking.transferBatch([{ ...items[0]!, id: 'P-9', amount: 0 }]))).toBe('INVALID_AMOUNT');
    expect(await code(f.banking.transferBatch([items[2]!, items[2]!]))).toBe('DUPLICATE_TRANSFER');
  });
});

describe('푸시', () => {
  it('무효 토큰', async () => {
    expect(await f.push.send({ token: 'bad-token-1', title: '배송 시작', body: '...' })).toEqual({ ok: false, invalidToken: true });
    expect(await f.push.send({ token: 'tok-1', title: '배송 시작', body: '...', link: '/orders/1' })).toEqual({ ok: true });
    expect(f.push.sent()).toHaveLength(1);
  });
});

describe('연동 고르기 (getIntegrations)', () => {
  beforeEach(() => resetIntegrations());

  it('운영이 아니면 기본 fake, 같은 객체를 돌려줌', () => {
    const env = { NODE_ENV: 'development' };
    expect(integrationsMode(env)).toBe('fake');
    expect(getIntegrations(env).mode).toBe('fake');
    expect(getIntegrations(env)).toBe(getIntegrations(env));
    expect(getFakeIntegrations(env).payment).toBe(getIntegrations(env).payment);
  });

  it('운영에서 fake 를 고르면 오류', () => {
    expect(() => getIntegrations({ NODE_ENV: 'production', INTEGRATIONS_MODE: 'fake' })).toThrow(/운영.*가짜/);
    // APP_ENV 가 운영이면 NODE_ENV 와 관계없이 거부, local/staging 이면 production 빌드에서도 허용
    expect(() => getIntegrations({ NODE_ENV: 'development', APP_ENV: 'production', INTEGRATIONS_MODE: 'fake' })).toThrow(/운영.*가짜/);
    expect(() => getIntegrations({ NODE_ENV: 'production', APP_ENV: 'local', INTEGRATIONS_MODE: 'fake' })).not.toThrow();
    expect(() => getIntegrations({ NODE_ENV: 'production', APP_ENV: 'prod' })).toThrow(/APP_ENV/);
  });

  it('real 은 아직 구현 전이라 오류, 이상한 값도 오류', () => {
    expect(() => getIntegrations({ NODE_ENV: 'production' })).toThrow(/아직 구현되지 않았습니다/);
    expect(() => getIntegrations({ INTEGRATIONS_MODE: 'mock' })).toThrow(/INTEGRATIONS_MODE/);
  });
});

describe('가리기 (mask)', () => {
  it('휴대폰 · 계좌 · 이름', () => {
    expect(mask.phone('010-1234-5678')).toBe('010-****-5678');
    expect(mask.phone('01012345678')).toBe('010-****-5678');
    expect(mask.account('123-456-7890', '국민')).toBe('국민 ***-7890');
    expect(mask.account('1234567890')).toBe('***-7890');
    expect(mask.account('12')).toBe('****');
    expect(mask.name('홍길동')).toBe('홍*동');
    expect(mask.name('남궁민수')).toBe('남**수');
    expect(mask.name('김철')).toBe('김*');
  });
});
