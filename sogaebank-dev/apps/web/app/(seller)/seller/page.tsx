import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { Bars, Cols, PageHead, SampleNote, Stats, Table, won, type Col } from '@/ui/kit';
import { Callout, OrderBadge, TodoCards, sx } from '@/ui/seller';
import { dailySales, inquiries, orders, products, seller, settlements, type SellerOrder } from '@/mock/seller';

export const metadata: Metadata = { title: '판매자 홈' };

const cols: Col<SellerOrder>[] = [
  {
    key: 'no',
    label: '주문번호',
    render: (r) => (
      <span>
        <span className={sx.orderNo}>{r.no}</span>
        <br />
        <small className={sx.muted}>{r.date}</small>
      </span>
    ),
  },
  { key: 'item', label: '상품' },
  { key: 'amount', label: '내 판매액', align: 'num', render: (r) => won(r.amount) },
  { key: 'status', label: '상태', align: 'center', render: (r) => <OrderBadge status={r.status} /> },
];

export default function SellerHome() {
  const newCount = orders.filter((o) => o.status === 'PAID').length;
  const readyCount = orders.filter((o) => o.status === 'PREPARING').length;
  const lateCount = orders.filter((o) => o.late).length;
  const openQna = inquiries.filter((q) => !q.answer).length;
  const soldOut = products.filter((p) => p.status === 'SOLD_OUT').length;
  const onSale = products.filter((p) => p.status === 'ON_SALE').length;
  const next = settlements.find((x) => x.status !== 'PAID');
  const monthSales = dailySales.reduce((a, d) => a + d.value, 0) + 412_300;
  const recent = [...orders].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);

  return (
    <>
      <SampleNote screen="SEL-03" />
      <PageHead
        title="판매자 홈"
        desc={`${seller.company} · 오늘 처리할 일과 판매 현황입니다 (2026-12-11 기준)`}
        actions={
          <>
            <ButtonLink href="/seller/add">+ 상품 개별 등록</ButtonLink>
            <ButtonLink href="/seller/bulk" variant="ghost">
              상품 일괄 등록
            </ButtonLink>
            <ButtonLink href="/seller/orders" variant="ghost">
              주문 처리
            </ButtonLink>
          </>
        }
      />
      {lateCount ? (
        <Callout tone="warn">
          <p>
            <b>발송 기한이 지난 주문 {lateCount}건이 있습니다.</b> 결제일 + 영업일 3일(주말·공휴일 제외) 안에 송장을 입력해 주세요.
          </p>
        </Callout>
      ) : null}
      <TodoCards
        items={[
          { label: '오늘 신규 주문', value: `${newCount}건`, href: '/seller/orders?tab=new', icon: 'receipt', sub: '발주 확인 대기' },
          {
            label: '배송 대기',
            value: `${readyCount}건`,
            href: '/seller/orders?tab=ready',
            icon: 'truck',
            sub: '송장 입력 대기',
            tone: lateCount ? 'alert' : undefined,
          },
          {
            label: '정산 예정',
            value: next ? won(next.net) : '-',
            href: '/seller/settle',
            icon: 'banknote',
            sub: next ? `${next.payDate} 지급 예정` : undefined,
            tone: 'acc',
          },
          {
            label: '문의 미답변',
            value: `${openQna}건`,
            href: '/seller/qna',
            icon: 'message',
            sub: '답변 대기 문의',
            tone: openQna ? 'alert' : undefined,
          },
        ]}
      />
      <Stats
        items={[
          { label: '판매중 상품', value: `${onSale}개`, sub: `전체 ${products.length}개` },
          { label: '품절 상품', value: `${soldOut}개`, tone: soldOut ? 'bad' : undefined, sub: '재고를 채워 주세요' },
          { label: '이번 달 판매액', value: won(monthSales), tone: 'pri', sub: '12/01 ~ 12/11, 취소 제외' },
        ]}
      />
      <Cols>
        <Card title="최근 주문">
          <Table cols={cols} rows={recent} empty="아직 주문이 없습니다. 먼저 상품을 등록해 보세요" />
        </Card>
        <Card title="최근 7일 판매액">
          <Bars data={dailySales} format={won} />
          <p className="sr-only">막대는 하루 판매액(배송비 제외, 내 상품만)입니다.</p>
        </Card>
      </Cols>
    </>
  );
}
