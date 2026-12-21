import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, PageHead, Pager, SampleNote, Table, Tabs, Toolbar, won, type Col } from '@/ui/kit';
import { Callout, OrderBadge, SmallBtn, sx } from '@/ui/seller';
import { COURIERS, ORDER_TABS, orders, type SellerOrder } from '@/mock/seller';

export const metadata: Metadata = { title: '주문 · 배송 관리' };

function ShipInput({ r }: { r: SellerOrder }) {
  return (
    <span className={sx.ship}>
      <select aria-label={`${r.no} 택배사`} defaultValue={COURIERS[0]}>
        {COURIERS.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <input aria-label={`${r.no} 송장번호`} inputMode="numeric" placeholder="송장번호 (숫자·하이픈)" />
      <SmallBtn primary>송장 입력</SmallBtn>
    </span>
  );
}

function action(r: SellerOrder) {
  switch (r.status) {
    case 'PAID':
      return <SmallBtn primary>발주 확인</SmallBtn>;
    case 'PREPARING':
      return <ShipInput r={r} />;
    case 'SHIPPING':
      return <SmallBtn>송장 수정</SmallBtn>;
    case 'CANCEL_REQ':
    case 'RETURN_REQ':
      return (
        <span className={sx.btnRow}>
          <SmallBtn primary>승인</SmallBtn>
          <SmallBtn>거절</SmallBtn>
        </span>
      );
    default:
      return <span className={sx.muted}>-</span>;
  }
}

const base: Col<SellerOrder>[] = [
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
  { key: 'buyer', label: '구매자' },
  {
    key: 'item',
    label: '상품',
    render: (r) => (
      <span>
        {r.item}
        {r.option !== '-' ? (
          <>
            <br />
            <small className={sx.muted}>{r.option}</small>
          </>
        ) : null}
      </span>
    ),
  },
  { key: 'qty', label: '수량', align: 'num' },
  { key: 'amount', label: '내 판매액', align: 'num', render: (r) => won(r.amount) },
  {
    key: 'status',
    label: '상태',
    align: 'center',
    render: (r) => (
      <span className={sx.chips}>
        <OrderBadge status={r.status} />
        {r.late ? <Badge tone="bad">발송 지연</Badge> : null}
      </span>
    ),
  },
];

const dueCol: Col<SellerOrder> = {
  key: 'dueDate',
  label: '발송 기한',
  render: (r) => <span className={r.late ? sx.badText : undefined}>{r.dueDate}</span>,
};
const trackCol: Col<SellerOrder> = {
  key: 'tracking',
  label: '송장',
  render: (r) => (r.tracking ? `${r.courier} ${r.tracking}` : '-'),
};
const reasonCol: Col<SellerOrder> = { key: 'reason', label: '사유', render: (r) => r.reason ?? '-' };
const actCol: Col<SellerOrder> = { key: 'act', label: '처리', render: action };

type Props = { searchParams: Promise<{ tab?: string }> };

export default async function SellerOrders({ searchParams }: Props) {
  const { tab } = await searchParams;
  const current = ORDER_TABS.find((t) => t.key === tab) ?? ORDER_TABS[0];
  const statuses: readonly string[] = current.statuses;
  const rows = orders.filter((o) => statuses.includes(o.status));
  const count = (k: (typeof ORDER_TABS)[number]) => orders.filter((o) => (k.statuses as readonly string[]).includes(o.status)).length;
  const cols =
    current.key === 'claim'
      ? [...base, reasonCol, actCol]
      : current.key === 'new' || current.key === 'ready'
        ? [...base, dueCol, actCol]
        : [...base, trackCol, actCol];

  return (
    <>
      <SampleNote screen="SEL-07" />
      <PageHead title="주문 · 배송 관리" desc="내 상품 줄만 보입니다. 새 주문을 발주 확인하고 송장을 입력해 배송을 시작합니다." />
      <Callout tone="warn">
        <p>
          발송 기한은 <b>결제일 + 영업일 3일</b>(주말·공휴일 제외)입니다. 12월 25일(성탄절)은 영업일에서 빠집니다.
        </p>
      </Callout>
      <Card>
        <Toolbar>
          <Field label="시작일">
            <Input type="date" defaultValue="2026-12-01" />
          </Field>
          <Field label="끝일">
            <Input type="date" defaultValue="2026-12-11" />
          </Field>
          <Field label="주문번호·구매자">
            <Input type="search" placeholder="검색어" />
          </Field>
          <Field label=" ">
            <Button>조회</Button>
          </Field>
        </Toolbar>
        <Tabs
          items={ORDER_TABS.map((t) => ({
            label: `${t.label} ${count(t)}`,
            href: t.key === 'new' ? '/seller/orders' : `/seller/orders?tab=${t.key}`,
          }))}
          active={`${current.label} ${rows.length}`}
        />
        {current.key === 'ready' ? (
          <p className={sx.muted}>택배사를 고르고 송장번호(숫자·하이픈 8~20자)를 넣은 뒤 [송장 입력]을 누르면 배송중으로 바뀝니다.</p>
        ) : null}
        {current.key === 'claim' ? (
          <p className={sx.muted}>반품 승인 때 돌아온 상품 상태(정상 → 재고 복원 / 파손 → 판매 금지·보관 30일)를 꼭 골라 주세요.</p>
        ) : null}
        <Table cols={cols} rows={rows} empty="조회 기간에 주문이 없습니다" />
        <Pager page={1} pages={1} />
      </Card>
      {current.key === 'ready' ? (
        <Card title="송장 일괄 입력">
          <p className={sx.muted}>주문번호·택배사·송장번호 3열 CSV로 여러 건을 한 번에 입력할 수 있습니다.</p>
          <div className={sx.btnStart}>
            <Button variant="ghost">양식 내려받기</Button>
            <Button variant="ghost">파일 올리기</Button>
          </div>
        </Card>
      ) : null}
    </>
  );
}
