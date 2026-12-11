import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { Badge, PageHead, SampleNote, Stats, Table, Tabs, num } from '@/ui/kit';
import { Callout, oc, Signed } from '@/ui/office/parts';
import { EARNINGS_LEDGER, POINT_LEDGER, WALLET, type LedgerRow } from '@/mock/office';

export const metadata: Metadata = { title: '내 포인트 지갑' };

const kindTone = (k: string) =>
  k === '적립' || k === '해제' || k === '충전' || k === '보너스' ? 'ok' : k === '회수' || k === '소멸' ? 'bad' : 'sub';

function Ledger({ rows }: { rows: LedgerRow[] }) {
  return (
    <Table
      rows={rows}
      cols={[
        { key: 'date', label: '날짜' },
        { key: 'kind', label: '구분', render: (r) => <Badge tone={kindTone(r.kind)}>{r.kind}</Badge> },
        { key: 'desc', label: '내용' },
        { key: 'amount', label: '금액', align: 'num', render: (r) => <Signed n={r.amount} unit="P" /> },
        { key: 'balance', label: '잔액', align: 'num', render: (r) => `${num(r.balance)}P` },
      ]}
    />
  );
}

export default function WalletPage() {
  return (
    <>
      <SampleNote screen="OFF-06" />
      <PageHead
        title="내 포인트 지갑"
        desc="포인트를 출금 가능 / 출금 불가(정산 대기 · 쇼핑 전용) / 예상 수당으로 나눠 보여 드립니다. 1P = 1원."
        actions={
          <>
            <ButtonLink href="/office/withdraw">출금 신청</ButtonLink>
            <ButtonLink href="/" variant="ghost">
              쇼핑하기
            </ButtonLink>
          </>
        }
      />
      <Stats
        items={[
          { label: '출금 가능', value: `${num(WALLET.available)}P`, tone: 'pri', sub: '확정 수당 90% + 월말 해제분' },
          { label: '출금 불가 · 정산 대기', value: `${num(WALLET.reserved)}P`, sub: `${WALLET.reservedReleaseDate} 출금 가능으로 이동` },
          {
            label: '출금 불가 · 쇼핑 전용',
            value: `${num(WALLET.shopCharge + WALLET.shopBonus)}P`,
            sub: `충전 ${num(WALLET.shopCharge)}P · 보너스 ${num(WALLET.shopBonus)}P`,
          },
          { label: '예상 수당 (구매 확정 전)', value: `+${num(WALLET.estimated)}P`, sub: '잔액 아님 · 확정 다음 날 정산' },
        ]}
      />
      <Callout tone="bad">
        보너스·적립금 {num(WALLET.shopBonus)}P는 {WALLET.shopBonusExpire}에 소멸 예정입니다. 충전 포인트는 5년간 쓸 수 있고 환불할 수
        있습니다.
      </Callout>
      <Callout tone="info" title={`오늘 새벽 정산 +${num(WALLET.todaySettled.total)}P`}>
        {WALLET.todaySettled.detail}
      </Callout>
      <Card>
        <Tabs
          items={[{ label: '수당 포인트 내역' }, { label: '쇼핑 포인트 내역' }, { label: '출금 내역', href: '/office/withdrawals' }]}
          active="수당 포인트 내역"
        />
        <Ledger rows={EARNINGS_LEDGER} />
        <p className={oc.muted}>수당 포인트로 몰에서 결제하면 원천징수 3.3%가 함께 차감됩니다(예: 10,000원 결제 → 10,341P).</p>
      </Card>
      <Card title="쇼핑 포인트 내역 (충전 · 보너스 · 사용 · 소멸)">
        <Ledger rows={POINT_LEDGER} />
        <p className={oc.muted}>사용 순서: 보너스·적립금 → 충전 포인트 → 수당 포인트.</p>
      </Card>
    </>
  );
}
