import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, PageHead, Pager, SampleNote, Select, Stats, Table, Toolbar, cx, won, type Tone } from '@/ui/kit';
import { orders, type OrderStatus } from '@/mock/admin';

export const metadata: Metadata = { title: '전체 주문' };

const tone: Record<OrderStatus, Tone> = {
  결제완료: 'warn',
  배송준비: 'pri',
  배송중: 'pri',
  배송완료: 'acc',
  구매확정: 'ok',
  반품요청: 'bad',
  취소: 'sub',
};
const aidTone = { 발급: 'ok', 대기: 'warn', 실패: 'bad' } as const;

export default function AdminOrdersPage() {
  const total = orders.reduce((a, o) => a + o.amount, 0);
  return (
    <>
      <SampleNote screen="ADM-07" />
      <PageHead
        title="전체 주문"
        desc="모든 주문의 상태·송장·공제번호를 확인합니다. 구매자 정보는 가려서 보입니다."
        actions={<Button variant="ghost">엑셀 내려받기</Button>}
      />
      <Stats
        items={[
          { label: '조회 결과', value: `${orders.length}건`, sub: won(total) },
          { label: '발주 전 (결제완료)', value: `${orders.filter((o) => o.status === '결제완료').length}건`, tone: 'bad' },
          { label: '반품 요청', value: `${orders.filter((o) => o.status === '반품요청').length}건` },
          { label: '공제번호 실패', value: `${orders.filter((o) => o.aid === '실패').length}건`, tone: 'bad' },
        ]}
      />
      <Card title="주문 목록">
        <form role="search">
          <Toolbar>
            <Field label="시작일">
              <Input type="date" defaultValue="2026-12-01" />
            </Field>
            <Field label="종료일">
              <Input type="date" defaultValue="2026-12-11" />
            </Field>
            <Field label="상태">
              <Select options={['전체 상태', '결제완료', '배송준비', '배송중', '배송완료', '구매확정', '반품요청', '취소']} />
            </Field>
            <Field label="판매 방식">
              <Select options={['전체', '직매입', '위탁', '중개']} />
            </Field>
            <Field label="주문번호·구매자">
              <Input placeholder="주문번호 또는 구매자" />
            </Field>
            <Field label="&nbsp;">
              <Button type="submit">조회</Button>
            </Field>
          </Toolbar>
        </form>
        <Table
          cols={[
            { key: 'no', label: '주문번호', render: (r) => <b>{r.no}</b> },
            { key: 'date', label: '주문일' },
            { key: 'buyer', label: '구매자' },
            { key: 'item', label: '상품' },
            { key: 'sellers', label: '판매자' },
            { key: 'amount', label: '금액', align: 'num', render: (r) => won(r.amount) },
            { key: 'status', label: '상태', render: (r) => <Badge tone={tone[r.status]}>{r.status}</Badge> },
            { key: 'invoice', label: '송장' },
            { key: 'aid', label: '공제번호', render: (r) => <Badge tone={aidTone[r.aid]}>{r.aid}</Badge> },
            { key: 'shop', label: '개인몰', render: (r) => r.shop ?? <span className={cx.muted}>-</span> },
          ]}
          rows={orders.map((o) => ({ ...o }))}
          empty="조건에 맞는 주문이 없습니다"
        />
        <Pager page={1} pages={8} />
        <p className={cx.muted}>
          공제번호는 직접판매공제조합 공제 계약 번호입니다. 실패 건은 자동으로 다시 요청하며, 3회 실패하면 위험 신호로 알립니다.
        </p>
      </Card>
    </>
  );
}
