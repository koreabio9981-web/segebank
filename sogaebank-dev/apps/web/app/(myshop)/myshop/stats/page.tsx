import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { Bars, Badge, num, won, SampleNote, Select, Table, type Col } from '@/ui/kit';
import { SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { MONTH, MONTH_OPTIONS, RECENT_ORDERS, WEEKLY } from '@/mock/myshop';

export const metadata: Metadata = { title: '개인몰 실적' };

type Line = { name: string; orders: number; amount: number; pv: number };
const lineCols: Col<Line>[] = [
  { key: 'name', label: '구분' },
  { key: 'orders', label: '주문', align: 'num', render: (r) => num(r.orders) },
  { key: 'amount', label: '금액', align: 'num', render: (r) => won(r.amount) },
  { key: 'pv', label: 'PV', align: 'num', render: (r) => num(r.pv) },
];

type Ord = (typeof RECENT_ORDERS)[number];
const orderCols: Col<Ord>[] = [
  { key: 'date', label: '날짜' },
  { key: 'buyer', label: '구매자', render: (r) => `${r.buyer} (${r.kind})` },
  { key: 'amount', label: '금액', align: 'num', render: (r) => won(r.amount) },
  {
    key: 'mine',
    label: '실적',
    render: (r) => (r.mine ? <Badge tone="pri">내 실적</Badge> : <Badge>회원 본인</Badge>),
  },
];

export default function StatsPage() {
  const c = MONTH.consumer;
  const d = MONTH.distributorRef;
  return (
    <ShopPage
      title="개인몰 실적"
      wide
      foot={
        <ButtonLink href="/myshop/manage" variant="ghost" className={ss.full}>
          ← 관리로
        </ButtonLink>
      }
    >
      <SampleNote screen="SHOP-10" />
      <div className={ss.select}>
        <Select options={MONTH_OPTIONS} defaultValue={MONTH.label} aria-label="달 선택" />
        <p className={ss.note}>{MONTH.asOf} 기준 · 구매 확정분</p>
      </div>
      <div className={ss.split}>
        <div>
          <SBox title="내 실적 (소비자 회원 구매)">
            <Table<Line>
              cols={lineCols}
              rows={[
                { name: '소비자 회원 구매 (주인 실적)', ...c },
                { name: '내 실적 합계', ...c },
              ]}
            />
            <p className={ss.note}>
              확정 대기 {MONTH.pending.orders}건 · {won(MONTH.pending.amount)}
            </p>
          </SBox>
          <SBox title="참고: 판매원 회원 구매 (주인 실적 아님)">
            <Table<Line> cols={lineCols} rows={[{ name: '판매원 회원 구매 (그 회원 본인 실적)', ...d }]} />
          </SBox>
        </div>
        <SBox title="최근 6주 추이">
          <h3 className={ss.barsTitle}>방문</h3>
          <Bars data={WEEKLY.map((w) => ({ label: w.label, value: w.visits }))} />
          <h3 className={ss.barsTitle}>주문 (건)</h3>
          <Bars data={WEEKLY.map((w) => ({ label: w.label, value: w.orders }))} tone="var(--acc)" />
          <h3 className={ss.barsTitle}>소비자 회원 PV</h3>
          <Bars data={WEEKLY.map((w) => ({ label: w.label, value: w.pv }))} tone="var(--ok)" />
        </SBox>
      </div>
      <SBox title="최근 주문">
        <Table<Ord> cols={orderCols} rows={RECENT_ORDERS} />
      </SBox>
      <section className={ss.infoBox}>
        소비자 회원(판매원 아님)이 산 상품의 실적(PV)은 내 구매 실적으로 인정되어 수당 자격 계산에 들어갑니다. 판매원 회원이 산 것은 그 회원
        본인 실적입니다. 수당은 후원수당 기준서에 정한 대로만 계산되며, 개인몰만을 위한 별도 수당은 없습니다. 소비자 회원 매출은 회사의 수당
        지급률 계산(분모)에는 넣지 않습니다.
      </section>
    </ShopPage>
  );
}
