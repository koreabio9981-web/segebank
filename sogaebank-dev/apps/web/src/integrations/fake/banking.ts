// 가짜 펌뱅킹: 계좌 실명확인 + 대량 이체
// 규칙: 계좌번호 끝이 0000 이면 '계좌 오류'. 예금주는 setHolder 로 등록한 이름(없으면 요청한 이름)과 비교합니다.
import { ApiError } from '@/lib/errors';
import { assertAmount, digits } from '../common';
import type { AccountCheck, AccountInput, Banking, TransferItem, TransferResult } from '../types';

const BAD_ACCOUNT = '계좌 오류';
const sameName = (a: string, b: string) => a.replace(/\s/g, '') === b.replace(/\s/g, '');
const keyOf = (bank: string, accountNo: string) => `${bank.trim()}|${digits(accountNo)}`;

export class FakeBanking implements Banking {
  private holders = new Map<string, string>();
  private paid = new Map<string, TransferResult & { amount: number }>();
  private seq = 0;

  constructor(private now: () => Date = () => new Date()) {}

  reset() {
    this.holders.clear();
    this.paid.clear();
    this.seq = 0;
  }

  /** 테스트용: 이 계좌의 실제 예금주를 정해 둡니다 */
  setHolder(bank: string, accountNo: string, holderName: string) {
    this.holders.set(keyOf(bank, accountNo), holderName);
  }

  /** 테스트용: 이체된 건 (id 별) */
  transfers() {
    return [...this.paid.values()].map((t) => ({ ...t }));
  }

  private lookup(bank: string, accountNo: string, asked: string): { exists: boolean; holder: string } {
    const a = digits(accountNo);
    if (!bank?.trim() || a.length < 8 || a.endsWith('0000')) return { exists: false, holder: '' };
    return { exists: true, holder: this.holders.get(keyOf(bank, accountNo)) ?? asked };
  }

  async verifyAccount({ bank, accountNo, holderName }: AccountInput): Promise<AccountCheck> {
    const l = this.lookup(bank, accountNo, holderName);
    if (!l.exists) return { ok: false, holderName: '', reason: BAD_ACCOUNT };
    if (!sameName(l.holder, holderName)) return { ok: false, holderName: l.holder, reason: '예금주 불일치' };
    return { ok: true, holderName: l.holder };
  }

  async transferBatch(items: TransferItem[]) {
    // 잘못된 요청(금액·중복 id)은 한 건도 보내기 전에 막습니다
    const seen = new Set<string>();
    for (const it of items) {
      if (!it.id) throw new ApiError(400, 'INVALID_TRANSFER', '지급 건 번호가 없습니다');
      if (seen.has(it.id)) throw new ApiError(400, 'DUPLICATE_TRANSFER', `같은 지급 건이 두 번 들어 있습니다: ${it.id}`);
      seen.add(it.id);
      assertAmount(it.amount, '이체 금액');
    }
    const batchId = `fake_batch_${String(++this.seq).padStart(6, '0')}`;
    const results: TransferResult[] = items.map((it) => {
      const done = this.paid.get(it.id);
      if (done) return { id: it.id, status: 'PAID', transferredAt: done.transferredAt }; // 이미 보낸 건은 다시 보내지 않음
      const l = this.lookup(it.bank, it.accountNo, it.holder);
      if (!l.exists) return { id: it.id, status: 'FAILED', reason: BAD_ACCOUNT };
      if (!sameName(l.holder, it.holder)) return { id: it.id, status: 'FAILED', reason: '예금주 불일치' };
      const r: TransferResult = { id: it.id, status: 'PAID', transferredAt: this.now() };
      this.paid.set(it.id, { ...r, amount: it.amount });
      return r;
    });
    return { batchId, results };
  }
}
