import type { Metadata } from 'next';
import { withholding, payoutNet } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { Badge, PageHead, Pager, SampleNote, Select, Stats, Table, Toolbar, Field, won } from '@/ui/kit';
import { Callout, oc } from '@/ui/office/parts';
import { withdrawTone } from '@/ui/office/tone';
import { WALLET, WITHDRAWALS } from '@/mock/office';

export const metadata: Metadata = { title: '출금 내역' };

export default function WithdrawalsPage() {
  const paid = WITHDRAWALS.filter((w) => w.status === '출금완료');
  const sum = (f: (n: number) => number) => paid.reduce((a, w) => a + f(w.amount), 0);
  return (
    <>
      <SampleNote screen="OFF-06" />
      <PageHead
        title="출금 내역"
        desc="수당 포인트 출금 신청과 처리 상태입니다. 1P = 1원."
        actions={<ButtonLink href="/office/withdraw">출금 신청</ButtonLink>}
      />
      <Stats
        items={[
          { label: '출금 가능', value: `${WALLET.available.toLocaleString('ko-KR')}P`, tone: 'pri' },
          { label: '누적 출금 신청액', value: won(sum((n) => n)), sub: '출금완료 기준' },
          { label: '누적 원천징수', value: won(sum(withholding)) },
          { label: '누적 실지급', value: won(sum(payoutNet)) },
        ]}
      />
      <Callout tone="warn">12/31 22:00에 남은 출금 가능 잔액이 자동으로 출금 신청됩니다(1만 원 미만은 다음 달로 이월, 소멸 없음).</Callout>
      <Card>
        <Toolbar>
          <Field label="기간">
            <Select options={['최근 3개월', '최근 6개월', '올해']} defaultValue="최근 3개월" />
          </Field>
          <Field label="상태">
            <Select options={['전체', '신청', '보류', '이체 중', '출금완료', '실패', '취소']} />
          </Field>
        </Toolbar>
        <Table
          rows={WITHDRAWALS}
          cols={[
            { key: 'date', label: '신청일' },
            { key: 'kind', label: '구분' },
            { key: 'amount', label: '신청액', align: 'num', render: (r) => won(r.amount) },
            { key: 'tax', label: '원천징수 3.3%', align: 'num', render: (r) => won(withholding(r.amount)) },
            { key: 'net', label: '실지급', align: 'num', render: (r) => <b>{won(payoutNet(r.amount))}</b> },
            { key: 'account', label: '계좌' },
            {
              key: 'status',
              label: '상태',
              render: (r) => (
                <span>
                  <Badge tone={withdrawTone[r.status]}>{r.status}</Badge>
                  {r.note ? <span className={oc.cellSub}>{r.note}</span> : null}
                </span>
              ),
            },
          ]}
        />
        <Pager page={1} pages={2} />
        <p className={oc.muted}>
          &apos;신청&apos; 상태는 영업일 16:00 이체 마감 전까지 취소할 수 있습니다. 실패한 이체는 포인트를 돌려 드립니다.
        </p>
      </Card>
    </>
  );
}
