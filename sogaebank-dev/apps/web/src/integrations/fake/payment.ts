// 가짜 PG: 메모리에 결제 기록을 두고 승인·취소·웹훅을 흉내 냅니다 (테스트·로컬 전용)
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { ApiError } from '@/lib/errors';
import { assertAmount, readHeader } from '../common';
import type {
  ApprovedPayment,
  CancelInput,
  CancelResult,
  ConfirmInput,
  HeaderBag,
  PaymentGateway,
  PaymentStatus,
  PaymentWebhookEvent,
  PreparedPayment,
  PrepareInput,
} from '../types';

export const SIGNATURE_HEADER = 'x-pg-signature';

interface Rec {
  paymentKey: string;
  orderNo: string;
  amount: number;
  orderName: string;
  status: PaymentStatus;
  approvedAt?: Date;
  cancels: { amount: number; reason: string; at: Date }[];
}

const webhookSchema = z.object({
  eventId: z.string().min(1),
  type: z.enum(['PAYMENT_DONE', 'PAYMENT_CANCELED', 'PAYMENT_PARTIAL_CANCELED']),
  paymentKey: z.string().min(1),
  orderNo: z.string().min(1),
  status: z.enum(['READY', 'DONE', 'PARTIAL_CANCELED', 'CANCELED']),
  amount: z.number().int().positive(),
  balanceAmount: z.number().int().min(0),
});

const cancelledSum = (r: Rec) => r.cancels.reduce((s, c) => s + c.amount, 0);

export class FakePaymentGateway implements PaymentGateway {
  private byKey = new Map<string, Rec>();
  private byOrder = new Map<string, string>();
  private seq = 0;
  private eventSeq = 0;

  constructor(
    private secret = 'fake-webhook-secret',
    private now: () => Date = () => new Date(),
  ) {}

  reset() {
    this.byKey.clear();
    this.byOrder.clear();
    this.seq = 0;
    this.eventSeq = 0;
  }

  /** 테스트에서 기록 보기 */
  get(paymentKey: string) {
    const r = this.byKey.get(paymentKey);
    return r && { ...r, cancels: [...r.cancels], balanceAmount: r.amount - cancelledSum(r) };
  }

  async prepare(order: PrepareInput): Promise<PreparedPayment> {
    if (!order.orderNo) throw new ApiError(400, 'INVALID_ORDER', '주문번호가 없습니다');
    assertAmount(order.amount, '결제 금액');
    if (order.items?.length) {
      for (const it of order.items) assertAmount(it.amount, '상품 금액');
    }
    const orderName = !order.items?.length
      ? order.orderNo
      : order.items.length === 1
        ? order.items[0]!.name
        : `${order.items[0]!.name} 외 ${order.items.length - 1}건`;

    const existing = this.byOrder.get(order.orderNo);
    if (existing) {
      const r = this.byKey.get(existing)!;
      // 결제창을 다시 여는 경우: 같은 금액, 아직 승인 전이면 같은 결제 키를 돌려줍니다
      if (r.status !== 'READY' || r.amount !== order.amount)
        throw new ApiError(409, 'ORDER_ALREADY_PREPARED', '이미 결제가 진행된 주문입니다');
      return this.prepared(r);
    }
    const paymentKey = `fake_pay_${String(++this.seq).padStart(6, '0')}`;
    const r: Rec = { paymentKey, orderNo: order.orderNo, amount: order.amount, orderName, status: 'READY', cancels: [] };
    this.byKey.set(paymentKey, r);
    this.byOrder.set(order.orderNo, paymentKey);
    return this.prepared(r);
  }

  private prepared(r: Rec): PreparedPayment {
    return {
      paymentKey: r.paymentKey,
      orderNo: r.orderNo,
      amount: r.amount,
      orderName: r.orderName,
      checkoutUrl: `https://fake-pg.local/checkout/${r.paymentKey}`,
    };
  }

  async confirm({ paymentKey, orderNo, amount }: ConfirmInput): Promise<ApprovedPayment> {
    const r = this.byKey.get(paymentKey);
    if (!r || r.orderNo !== orderNo) throw new ApiError(404, 'PAYMENT_NOT_FOUND', '결제 정보를 찾을 수 없습니다');
    // 금액은 화면이 보낸 값을 믿지 않고 PG 기록과 다시 맞춰 봅니다 (위변조 방지)
    if (amount !== r.amount) throw new ApiError(400, 'AMOUNT_MISMATCH', '결제 금액이 주문 금액과 다릅니다');
    if (r.status === 'READY') {
      r.status = 'DONE';
      r.approvedAt = this.now();
    } else if (r.status !== 'DONE') throw new ApiError(409, 'PAYMENT_NOT_CONFIRMABLE', '취소된 결제입니다');
    // 이미 승인된 건은 같은 결과를 다시 돌려줍니다 (재시도 안전)
    return { paymentKey, orderNo, amount: r.amount, status: r.status, method: 'CARD', approvedAt: r.approvedAt! };
  }

  async cancel({ paymentKey, amount, reason }: CancelInput): Promise<CancelResult> {
    const r = this.byKey.get(paymentKey);
    if (!r) throw new ApiError(404, 'PAYMENT_NOT_FOUND', '결제 정보를 찾을 수 없습니다');
    if (!reason?.trim()) throw new ApiError(400, 'CANCEL_REASON_REQUIRED', '취소 사유를 적어 주세요');
    if (r.status === 'READY') throw new ApiError(409, 'PAYMENT_NOT_APPROVED', '승인되지 않은 결제입니다');
    const balance = r.amount - cancelledSum(r);
    if (balance === 0) throw new ApiError(409, 'ALREADY_CANCELED', '이미 전부 취소된 결제입니다');
    const amt = amount ?? balance;
    assertAmount(amt, '취소 금액');
    if (amt > balance) throw new ApiError(400, 'CANCEL_AMOUNT_EXCEEDED', `취소할 수 있는 금액(${balance}원)보다 많습니다`);
    const at = this.now();
    r.cancels.push({ amount: amt, reason, at });
    const total = cancelledSum(r);
    r.status = total === r.amount ? 'CANCELED' : 'PARTIAL_CANCELED';
    return { paymentKey, cancelledAmount: amt, totalCancelled: total, balanceAmount: r.amount - total, status: r.status, cancelledAt: at };
  }

  sign(rawBody: string) {
    return createHmac('sha256', this.secret).update(rawBody, 'utf8').digest('hex');
  }

  verifyWebhook(rawBody: string, headers: HeaderBag): boolean {
    const got = readHeader(headers, SIGNATURE_HEADER);
    if (!got || !/^[0-9a-f]{64}$/i.test(got)) return false;
    const a = Buffer.from(got.toLowerCase(), 'hex');
    const b = Buffer.from(this.sign(rawBody), 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }

  parseWebhook(rawBody: string): PaymentWebhookEvent {
    let data: unknown;
    try {
      data = JSON.parse(rawBody);
    } catch {
      throw new ApiError(400, 'INVALID_WEBHOOK', '웹훅 내용을 읽을 수 없습니다');
    }
    const p = webhookSchema.safeParse(data);
    if (!p.success) throw new ApiError(400, 'INVALID_WEBHOOK', '웹훅 모양이 맞지 않습니다');
    return p.data;
  }

  /** 테스트용: 지금 결제 상태로 서명된 웹훅(원문 + 머리글)을 만듭니다 */
  webhookFor(paymentKey: string): { rawBody: string; headers: Record<string, string> } {
    const r = this.byKey.get(paymentKey);
    if (!r) throw new ApiError(404, 'PAYMENT_NOT_FOUND', '결제 정보를 찾을 수 없습니다');
    const type: PaymentWebhookEvent['type'] =
      r.status === 'CANCELED' ? 'PAYMENT_CANCELED' : r.status === 'PARTIAL_CANCELED' ? 'PAYMENT_PARTIAL_CANCELED' : 'PAYMENT_DONE';
    const ev: PaymentWebhookEvent = {
      eventId: `fake_evt_${++this.eventSeq}`,
      type,
      paymentKey,
      orderNo: r.orderNo,
      status: r.status,
      amount: r.amount,
      balanceAmount: r.amount - cancelledSum(r),
    };
    const rawBody = JSON.stringify(ev);
    return { rawBody, headers: { [SIGNATURE_HEADER]: this.sign(rawBody) } };
  }
}
