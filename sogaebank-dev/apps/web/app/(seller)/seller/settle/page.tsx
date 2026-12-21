import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { PageHead, SampleNote, Stats, Table, won, type Col } from '@/ui/kit';
import { Callout, SettleBadge, sx } from '@/ui/seller';
import { SALE_MODE_LABEL, seller, settleItems, settlements, type Settlement } from '@/mock/seller';

export const metadata: Metadata = { title: '정산 내역' };

const cols: Col<Settlement>[] = [
  {
    key: 'period',
    label: '정산 기간',
    render: (r) => (
      <span>
        <b>{r.period}</b> <small className={sx.muted}>({r.range})</small>
      </span>
    ),
  },
  { key: 'count', label: '구매확정', align: 'num', render: (r) => `${r.count}건` },
  { key: 'gross', label: '판매액', align: 'num', render: (r) => won(r.gross) },
  { key: 'commission', label: `수수료 (${seller.commissionRate}%)`, align: 'num', render: (r) => `-${won(r.commission)}` },
  {
    key: 'adjust',
    label: '조정',
    align: 'num',
    render: (r) => (r.adjust ? <span className={sx.badText}>{won(r.adjust)}</span> : '-'),
  },
  { key: 'net', label: '정산액', align: 'num', render: (r) => <b>{won(r.net)}</b> },
  { key: 'payDate', label: '지급일' },
  { key: 'status', label: '상태', align: 'center', render: (r) => <SettleBadge status={r.status} /> },
];

export default function SellerSettle() {
  const upcoming = settlements.filter((x) => x.status !== 'PAID');
  const paid = settlements.filter((x) => x.status === 'PAID');
  const next = upcoming[0];
  const paidSum = paid.reduce((a, x) => a + x.net, 0);
  const feeSum = settlements.reduce((a, x) => a + x.commission, 0);

  return (
    <>
      <SampleNote screen="SEL-08" />
      <PageHead
        title={`정산 내역 (판매 수수료 ${seller.commissionRate}%, 월 2회)`}
        desc={`내 판매 방식: ${SALE_MODE_LABEL[seller.defaultMode]} · 정산 주기: 월 2회 (SEMIMONTHLY) · 구매 확정 기준`}
        actions={<Button variant="ghost">엑셀 내려받기</Button>}
      />
      <div className={sx.cycle}>
        <div>
          <b>1차 · 1일 ~ 15일 구매확정분</b>
          <span>그달 20일 지급</span>
        </div>
        <div>
          <b>2차 · 16일 ~ 말일 구매확정분</b>
          <span>다음 달 5일 지급</span>
        </div>
        <div>
          <b>정산액 = 판매액 − 수수료 + 조정</b>
          <span>반품은 다음 정산에서 차감, 지급일이 휴일이면 다음 영업일</span>
        </div>
      </div>
      <Stats
        items={[
          {
            label: '다음 정산 예정액',
            value: next ? won(next.net) : '-',
            tone: 'pri',
            sub: next ? `${next.payDate} 지급 예정` : undefined,
          },
          { label: '지급 완료 (최근 4회)', value: won(paidSum) },
          { label: '수수료 합계 (5회)', value: won(feeSum), sub: '부가세 별도 세금계산서 발행' },
        ]}
      />

      <Card title="정산 예정">
        <Table cols={cols} rows={upcoming} empty="정산 예정 내역이 없습니다" />
        <h3 className={sx.subTitle}>{next?.period} 구매확정 주문상품 (일부)</h3>
        <Table
          cols={[
            { key: 'no', label: '주문번호' },
            { key: 'item', label: '상품' },
            { key: 'confirmed', label: '구매확정일' },
            { key: 'amount', label: '판매액', align: 'num', render: (r) => won(r.amount) },
            {
              key: 'fee',
              label: '수수료',
              align: 'num',
              render: (r) => `-${won(Math.floor((r.amount * seller.commissionRate) / 100))}`,
            },
          ]}
          rows={settleItems}
        />
      </Card>

      <Card title="지급 완료">
        <Callout tone="warn">
          <p>
            2026-11 2차 정산에서 파손 반품 1건(44,000원)이 빠지고 구매자에게 환불되었습니다. 배송 중 파손은 택배사에 청구할 수 있습니다.
          </p>
        </Callout>
        <Table cols={cols} rows={paid} empty="아직 정산 내역이 없습니다. 구매 확정된 주문이 생기면 정산 기간마다 표시됩니다." />
        <p className={sx.muted}>
          지급 계좌: {seller.bank.name} {seller.bank.masked} ({seller.bank.holder}) · 계좌 변경은 판매자 정보에서 신청합니다.
        </p>
      </Card>
    </>
  );
}
