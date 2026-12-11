import type { Metadata } from 'next';
import { Badge, PageHead, SampleNote, Select, Table, Toolbar, won, type Col, type Tone } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { BtnRow, CardGrid, Help, blankWon, frCx as f } from '@/ui/franchise/parts';
import { BILLS, PLANS } from '@/mock/franchise';

export const metadata: Metadata = { title: '요금제·청구' };

type Bill = (typeof BILLS)[number];
const paidTone: Record<Bill['paid'], Tone> = { 납부: 'ok', 청구: 'warn', 미납: 'bad' };
const cols: Col<Bill>[] = [
  { key: 'tenant', label: '업체', render: (r) => <b>{r.tenant}</b> },
  { key: 'plan', label: '요금제' },
  { key: 'amount', label: '청구액', align: 'num', render: (r) => won(r.amount) },
  { key: 'billedAt', label: '청구일' },
  { key: 'paid', label: '납부', render: (r) => <Badge tone={paidTone[r.paid]}>{r.paid}</Badge> },
  {
    key: 'act',
    label: '처리',
    render: (r) =>
      r.paid === '납부' ? (
        '-'
      ) : (
        <span className={f.inlineBtns}>
          {r.paid === '미납' ? <Button className={f.small}>안내 발송</Button> : null}
          <Button variant="ghost" className={f.small}>
            납부 확인
          </Button>
        </span>
      ),
  },
];

export default function FrPlatformPlans() {
  return (
    <>
      <SampleNote screen="PLT-02">요금 금액은 결정 전이라 [ ]원으로, 청구표 금액은 예시 숫자로 표시합니다.</SampleNote>
      <PageHead
        title="요금제·청구"
        desc="C 솔루션 업체의 요금제와 이번 달 이용료 청구·납부 상태를 봅니다. B 독립몰은 판매자 정산에서 수수료로 처리합니다."
      />
      <CardGrid min={230}>
        {PLANS.map((p) => (
          <Card
            key={p.name}
            title={
              <>
                {p.name} {p.popular ? <Badge tone="pri">많이 씀</Badge> : null}
              </>
            }
            className={p.popular ? f.hot : undefined}
          >
            <p className={f.price}>월 {blankWon(p.fee)}</p>
            <ul className={f.list}>
              {p.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
            <Help>
              개설비 {blankWon(p.setupFee)} · 금액 결정 필요 · 이용 업체 {p.tenants}곳
            </Help>
            <BtnRow>
              <Button variant="ghost" className={f.small}>
                요금제 수정
              </Button>
            </BtnRow>
          </Card>
        ))}
      </CardGrid>
      <Card title="이번 달 청구 (2026년 12월)">
        <Toolbar>
          <Select options={['2026년 12월', '2026년 11월', '2026년 10월']} aria-label="청구 월" />
        </Toolbar>
        <Table cols={cols} rows={[...BILLS]} />
        <Help>
          미납 30일이면 이용 정지 안내, 60일이면 정지합니다(계약서 조건). 정지해도 데이터는 계약 기간 동안 보관한 뒤 반환·삭제합니다. 업체
          관리자는 자기 청구서만 업체 관리자 화면 &lsquo;이용료 청구서&rsquo;에서 봅니다.
        </Help>
      </Card>
    </>
  );
}
