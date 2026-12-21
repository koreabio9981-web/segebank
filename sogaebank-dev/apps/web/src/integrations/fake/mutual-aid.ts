// 가짜 공제조합: 공제번호 발급·해지. 실패를 흉내 낼 수 있어 3회 재시도 흐름을 시험할 수 있습니다
import { ApiError } from '@/lib/errors';
import { assertAmount, assertPhone, IntegrationError } from '../common';
import type { MutualAid, MutualAidIssueInput } from '../types';

interface Rec {
  mutualAidNo: string;
  orderNo: string;
  amount: number;
  issuedAt: Date;
  cancelledAt?: Date;
}

export class FakeMutualAid implements MutualAid {
  private byNo = new Map<string, Rec>();
  private byOrder = new Map<string, string>();
  private seq = 0;
  private failLeft = 0;
  private failAll = false;
  /** 테스트에서 몇 번 불렸는지 확인 */
  calls = { issue: 0, cancel: 0 };

  constructor(private now: () => Date = () => new Date()) {}

  reset() {
    this.byNo.clear();
    this.byOrder.clear();
    this.seq = 0;
    this.failLeft = 0;
    this.failAll = false;
    this.calls = { issue: 0, cancel: 0 };
  }

  /** 다음 n 번 요청(발급·해지)을 실패시킵니다 */
  failNext(n = 1) {
    this.failLeft = n;
  }
  /** 켜 두면 끌 때까지 모두 실패 */
  setFailAlways(on: boolean) {
    this.failAll = on;
  }

  get(mutualAidNo: string) {
    const r = this.byNo.get(mutualAidNo);
    return r && { ...r };
  }

  private maybeFail() {
    if (this.failAll || this.failLeft > 0) {
      if (this.failLeft > 0) this.failLeft--;
      throw new IntegrationError(502, 'MUTUAL_AID_FAILED', '공제조합 응답이 없습니다(가짜). 잠시 뒤 다시 시도합니다', true);
    }
  }

  async issue({ orderNo, amount, buyer }: MutualAidIssueInput) {
    this.calls.issue++;
    if (!orderNo) throw new ApiError(400, 'INVALID_ORDER', '주문번호가 없습니다');
    assertAmount(amount, '공제 대상 금액');
    if (!buyer?.name?.trim()) throw new ApiError(400, 'INVALID_NAME', '구매자 이름이 없습니다');
    assertPhone(buyer.phone);
    this.maybeFail();
    const had = this.byOrder.get(orderNo);
    if (had) {
      const r = this.byNo.get(had)!;
      return { mutualAidNo: r.mutualAidNo, issuedAt: r.issuedAt };
    }
    const mutualAidNo = `FMA${String(++this.seq).padStart(9, '0')}`;
    const r: Rec = { mutualAidNo, orderNo, amount, issuedAt: this.now() };
    this.byNo.set(mutualAidNo, r);
    this.byOrder.set(orderNo, mutualAidNo);
    return { mutualAidNo, issuedAt: r.issuedAt };
  }

  async cancel(mutualAidNo: string) {
    this.calls.cancel++;
    const r = this.byNo.get(mutualAidNo);
    if (!r) throw new ApiError(404, 'MUTUAL_AID_NOT_FOUND', '공제번호를 찾을 수 없습니다');
    this.maybeFail();
    r.cancelledAt ??= this.now();
    return { mutualAidNo, cancelledAt: r.cancelledAt };
  }
}
