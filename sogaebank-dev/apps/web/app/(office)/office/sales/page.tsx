import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Badge, Bars, Field, Input, PageHead, Pager, SampleNote, Stats, Table, Tabs, Toolbar, num, won } from '@/ui/kit';
import { Chips, oc } from '@/ui/office/parts';
import { orderTone } from '@/ui/office/tone';
import { ME, MONTHLY_SALES, MY_SALES, SHOP_SALES, type SaleRow } from '@/mock/office';

export const metadata: Metadata = { title: '매출 내역' };

function PvCell({ r }: { r: SaleRow }) {
  if (r.pvState === '없음') return <span className={oc.cellSub}>PV 없음</span>;
  if (r.pvState === '반품')
    return (
      <span>
        <span className={oc.strike}>{num(r.pv || 291_000)}</span> 0
      </span>
    );
  if (r.pvState === '예정') return <span className={oc.cellSub}>(예정) {num(r.pv)}</span>;
  return <>{num(r.pv)}</>;
}

export default function SalesPage() {
  return (
    <>
      <SampleNote screen="OFF-02" />
      <PageHead
        title="매출 내역"
        desc="쇼핑몰에서 결제하면 매출(구매)이 자동으로 쌓입니다. 별도의 '매출 신청'은 없습니다."
        actions={<ButtonLink href="/">쇼핑몰로 가기</ButtonLink>}
      />
      <Stats
        items={[
          { label: '총매출', value: won(ME.totalSales), sub: '취소·반품 제외' },
          { label: '총 PV (구매 확정)', value: num(ME.totalPv), tone: 'pri' },
          { label: '이번 달 구매', value: won(ME.monthSales), sub: '2026-12-01 ~ 오늘' },
        ]}
      />
      <Card>
        <Tabs items={[{ label: '내 구매' }, { label: '개인몰 소비자 판매' }]} active="내 구매" />
        <Toolbar>
          <Field label="시작일">
            <Input type="date" defaultValue="2026-11-01" />
          </Field>
          <Field label="종료일">
            <Input type="date" defaultValue="2026-12-11" />
          </Field>
          <Button>조회</Button>
        </Toolbar>
        <div style={{ marginBottom: 12 }}>
          <Chips items={['이번 달', '지난달', '3개월']} active="3개월" />
        </div>
        <Table
          rows={MY_SALES}
          cols={[
            { key: 'orderNo', label: '주문번호' },
            { key: 'date', label: '주문일' },
            { key: 'product', label: '상품' },
            { key: 'amount', label: '금액', align: 'num', render: (r) => won(r.amount) },
            { key: 'pv', label: 'PV', align: 'num', render: (r) => <PvCell r={r} /> },
            { key: 'status', label: '상태', render: (r) => <Badge tone={orderTone[r.status]}>{r.status}</Badge> },
          ]}
        />
        <Pager page={1} pages={3} />
        <p className={oc.muted}>
          PV(실적 점수) = 공급가 × 70%. 구매 확정 전에는 (예정)으로 표시되고, 반품되면 0이 됩니다. 중개 상품은 PV가 없습니다.
        </p>
      </Card>
      <Card title="개인몰 소비자 판매">
        <Table
          rows={SHOP_SALES}
          cols={[
            { key: 'orderNo', label: '주문번호' },
            { key: 'date', label: '주문일' },
            { key: 'buyer', label: '구매자' },
            { key: 'product', label: '상품' },
            { key: 'amount', label: '금액', align: 'num', render: (r) => won(r.amount) },
            { key: 'pv', label: 'PV', align: 'num', render: (r) => num(r.pv) },
            { key: 'status', label: '상태', render: (r) => <Badge tone={orderTone[r.status]}>{r.status}</Badge> },
          ]}
        />
        <p className={oc.muted}>개인몰 소비자 회원(판매원 아님)의 주문이며 구매자 이름은 가려서 보여 드립니다.</p>
      </Card>
      <Card title="월별 구매 금액">
        <Bars data={MONTHLY_SALES} format={won} />
      </Card>
    </>
  );
}
