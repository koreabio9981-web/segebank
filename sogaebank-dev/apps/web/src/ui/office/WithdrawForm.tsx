'use client';
/* 출금 신청 폼 (시안). 금액을 입력하면 원천징수 3.3% · 실지급액을 바로 계산해 보여 줍니다.
   계산은 @sogaebank/bonus-engine 만 사용. 실제 신청(서버 전송)은 하지 않습니다. */
import { checkWithdrawal, payoutNet, withholding } from '@sogaebank/bonus-engine';
import { useState } from 'react';
import { Button, ButtonLink } from '@/ui/Button';
import { Field, Input } from '@/ui/kit';
import s from './office.module.css';

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export function WithdrawForm({ available, account }: { available: number; account: string }) {
  const [raw, setRaw] = useState('100000');
  const amount = Number(raw.replace(/[^0-9]/g, '')) || 0;
  const check = checkWithdrawal(amount, available);
  const max = Math.floor(available / 1000) * 1000;
  const msg = check.ok
    ? null
    : check.code === 'INSUFFICIENT_BALANCE'
      ? `출금 가능 포인트(${available.toLocaleString('ko-KR')}P)를 넘었습니다. ${max.toLocaleString('ko-KR')}P 이하로 입력해 주세요`
      : '1만 원 이상, 1천 원 단위로 입력해 주세요';
  const tax = check.ok ? withholding(amount) : 0;
  const net = check.ok ? payoutNet(amount) : 0;
  const add = (n: number) => setRaw(String(Math.min(max, amount + n)));

  return (
    <form onSubmit={(e) => e.preventDefault()} aria-label="출금 신청">
      <Field label="신청 금액 (P)" help="1P = 1원 · 1만 원 이상, 1천 원 단위">
        <Input
          inputMode="numeric"
          value={raw}
          onChange={(e) => setRaw(e.target.value.replace(/[^0-9]/g, ''))}
          aria-invalid={!check.ok}
          aria-describedby="wd-msg"
        />
      </Field>
      <div className={s.quick}>
        <button type="button" onClick={() => add(100_000)}>
          +10만
        </button>
        <button type="button" onClick={() => add(500_000)}>
          +50만
        </button>
        <button type="button" onClick={() => setRaw(String(max))}>
          전액
        </button>
        <button type="button" onClick={() => setRaw('')}>
          지우기
        </button>
      </div>
      <p id="wd-msg" className={check.ok ? s.okMsg : s.err} aria-live="polite">
        {msg ?? '신청할 수 있는 금액입니다'}
      </p>
      <div className={s.calc}>
        <div>
          <span>신청 금액</span>
          <b>{won(check.ok ? amount : 0)}</b>
        </div>
        <div>
          <span>원천징수 3.3% (소득세 3% + 지방소득세 0.3%)</span>
          <b>− {won(tax)}</b>
        </div>
        <div className={s.calcTotal}>
          <span>실지급액</span>
          <b>{won(net)}</b>
        </div>
      </div>
      <p className={s.muted} style={{ margin: '0 0 12px' }}>
        3.3%는 수수료가 아니라 사업소득 원천징수입니다. 신청 다음 영업일에 {account}으로 입금됩니다(영업일 16:00 이후 신청은 다다음 영업일).
      </p>
      <div className={s.formActions}>
        <Button type="submit" disabled={!check.ok}>
          출금 신청
        </Button>
        <ButtonLink href="/office/bank" variant="ghost">
          계좌·주민번호 관리
        </ButtonLink>
      </div>
    </form>
  );
}
