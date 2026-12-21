import type { Metadata } from 'next';
import Link from 'next/link';
import { pointsForPayment } from '@sogaebank/bonus-engine';
import { MOCK_POINT_TX, MOCK_WALLET, type PointTx } from '@/mock/mall';
import { ButtonLink } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Badge, PageHead, SampleNote, Stats, Table, num } from '@/ui/kit';
import { BackLink, InfoBox, os } from '@/ui/mall/OrderParts';
import { sampleCtx } from '../../_sample/ctx';

export const metadata: Metadata = { title: '내 포인트', robots: { index: false } };

const KIND: Record<PointTx['kind'], string> = { ISSUE: '적립', USE: '사용', RESTORE: '복원', EXPIRE: '소멸', REFUND: '환불' };
const P = (n: number) => `${num(n)}P`;

// ACC-15 내 포인트 (몰 마이페이지형: 요약 카드 + 내역 표). 시안: 예시 데이터. 회원만, ③ 수당 포인트는 판매원만
export default async function MyPointsPage() {
  const { viewer } = await sampleCtx('/mypage/points');
  const w = MOCK_WALLET;
  const showEarnings = !!viewer?.distributor;
  const bonusTotal = w.bonus + w.reward;
  const total = bonusTotal + w.charge + (showEarnings ? w.earnings : 0);

  return (
    <div className={os.page}>
      <SampleNote screen="ACC-15" />
      <BackLink href="/mypage">마이페이지</BackLink>
      <PageHead
        title="내 포인트"
        actions={
          <ButtonLink href="/membership" variant="ghost">
            유료회원·충전 안내
          </ButtonLink>
        }
      />

      <section className={os.wallet} aria-label="쇼핑에 쓸 수 있는 포인트">
        <span>쇼핑에 쓸 수 있는 포인트</span>
        <b>{P(total)}</b>
      </section>

      <Stats
        items={[
          {
            label: '① 보너스·적립금',
            value: P(bonusTotal),
            sub: `보너스 ${P(w.bonus)} · 적립금 ${P(w.reward)} · ${w.bonusExpires.slice(5)} 소멸 예정`,
            tone: 'acc',
          },
          { label: '② 충전 포인트', value: P(w.charge), sub: `${w.chargeExpires}까지 · 환불 가능`, tone: 'pri' },
          ...(showEarnings ? [{ label: '③ 수당 포인트 (출금 가능)', value: P(w.earnings), sub: '출금 신청은 회원 오피스에서' }] : []),
        ]}
      />

      <InfoBox tone="warn">
        <p>
          보너스 <b>{P(w.bonus)}</b>가 {w.bonusExpires}에 사라집니다. 보너스 포인트는 환불되지 않습니다.
        </p>
      </InfoBox>
      <p className={os.help} style={{ marginBottom: 16 }}>
        결제할 때 ①→②{showEarnings ? '→③' : ''} 순서로 쓰입니다(결제 화면에서 바꿀 수 있음).
        {showEarnings
          ? ` 수당 포인트로 결제하면 원천징수 3.3%가 함께 차감됩니다(예: 10,000원 결제 = ${num(pointsForPayment(10_000))}P 차감). 수당 포인트는 쇼핑 포인트로 바꾸거나 보낼 수 없습니다.`
          : ''}{' '}
        포인트는 회원끼리 보낼 수 없습니다.
      </p>

      <Card title="사용 내역">
        <Table<PointTx & Record<string, unknown>>
          cols={[
            { key: 'date', label: '날짜' },
            { key: 'kind', label: '구분', render: (r) => <Badge tone={r.amount > 0 ? 'ok' : 'sub'}>{KIND[r.kind]}</Badge> },
            { key: 'bucket', label: '포인트' },
            {
              key: 'text',
              label: '내용',
              render: (r) => (r.orderNo ? <Link href={`/mypage/orders/${r.orderNo}`}>{`${r.text} (${r.orderNo})`}</Link> : r.text),
            },
            {
              key: 'amount',
              label: '금액',
              align: 'num',
              render: (r) => (
                <span className={r.amount > 0 ? os.amtPlus : os.amtMinus}>{`${r.amount > 0 ? '+' : '−'}${P(Math.abs(r.amount))}`}</span>
              ),
            },
          ]}
          rows={MOCK_POINT_TX as (PointTx & Record<string, unknown>)[]}
        />
      </Card>

      <div className={os.ctaRow}>
        <ButtonLink href="/membership" variant="ghost">
          남은 충전 포인트 환불 신청
        </ButtonLink>
      </div>
    </div>
  );
}
