import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { MOCK_ORDERS, RETURN_DAYS, type OrderStatus } from '@/mock/mall';
import { Card } from '@/ui/Card';
import { KV, PageHead, SampleNote, num, won } from '@/ui/kit';
import { BackLink, InfoBox, LineRow, StatusBadge, SumList, os } from '@/ui/mall/OrderParts';
import { summarize } from '@/ui/mall/orderMath';
import { sampleCtx } from '../../../_sample/ctx';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `주문 상세 ${(await params).id}`, robots: { index: false } };
}

const STEPS: { label: string; at: OrderStatus[] }[] = [
  { label: '결제완료', at: ['PAID', 'PREPARING', 'SHIPPING', 'DELIVERED', 'CONFIRMED'] },
  { label: '배송준비', at: ['PREPARING', 'SHIPPING', 'DELIVERED', 'CONFIRMED'] },
  { label: '배송중', at: ['SHIPPING', 'DELIVERED', 'CONFIRMED'] },
  { label: '배송완료', at: ['DELIVERED', 'CONFIRMED'] },
  { label: '구매확정', at: ['CONFIRMED'] },
];

// MALL-08 주문 상세 (명세 "주문번호 누름 → 주문 상세", 시안 없음): 상품별 상태 · 배송 조회 · 공제번호 · 결제 내역 · 취소/반품 신청
export default async function OrderDetailPage({ params }: Props) {
  const id = (await params).id;
  const { features } = await sampleCtx(`/mypage/orders/${encodeURIComponent(id)}`);
  const o = MOCK_ORDERS.find((x) => x.no === id);
  if (!o) notFound();

  const sum = summarize(o.items.map((i) => ({ productId: i.productId, qty: i.qty, price: i.price, option: i.option })));
  const points = o.pay.bonus + o.pay.charge + o.pay.earningsWon;
  const flow = !['CANCELLED', 'RETURN_REQ', 'RETURNED'].includes(o.status);
  const canCancel = o.status === 'PAID';
  const canReturn = o.status === 'DELIVERED';

  return (
    <div className={os.page}>
      <SampleNote screen="MALL-08" />
      <BackLink href="/mypage/orders">주문 내역</BackLink>
      <PageHead title="주문 상세" desc={`${o.no} · ${o.date} 주문`} actions={<StatusBadge status={o.status} />} />

      <div className={os.layout}>
        <div>
          <Card title="배송 조회">
            <div id="track" />
            {flow ? (
              <ol className={os.steps} aria-label="진행 단계">
                {STEPS.map((st) => (
                  <li key={st.label} className={st.at.includes(o.status) ? os.stepOn : undefined}>
                    {st.label}
                  </li>
                ))}
              </ol>
            ) : (
              <InfoBox tone="warn">
                <p>
                  {o.status === 'CANCELLED' ? '취소된 주문입니다. 사용한 포인트는 원래 종류로 되돌렸습니다.' : null}
                  {o.status === 'RETURN_REQ' ? '반품을 요청했습니다. 판매자가 회수 일정을 문자로 알려 드립니다.' : null}
                  {o.status === 'RETURNED' ? '반품이 끝났습니다.' : null}
                </p>
              </InfoBox>
            )}
            {o.tracking ? (
              <p className={os.meta} style={{ marginBottom: 10 }}>
                {o.courier} {o.tracking} · 택배사 조회는 연동 후 열립니다
              </p>
            ) : (
              <p className={os.help} style={{ marginTop: 0 }}>
                송장이 등록되면 배송 조회를 할 수 있습니다.
              </p>
            )}
            {o.events?.length ? (
              <ol className={os.timeline}>
                {o.events.map((e) => (
                  <li key={e.at}>
                    <time>{e.at}</time>
                    {e.text}
                  </li>
                ))}
              </ol>
            ) : null}
          </Card>

          <Card title={`주문 상품 ${sum.count}개`}>
            {sum.groups.map((g) => (
              <div key={g.seller}>
                <div className={os.groupHead}>
                  <b>{g.seller}</b>
                  <span className={os.meta}>배송비 {g.ship ? won(g.ship) : '무료'}</span>
                </div>
                {g.lines.map((l) => (
                  <LineRow key={l.productId} line={l}>
                    <div className={os.lineFoot}>
                      <span className={os.meta}>
                        {won(l.unit)} × {l.qty}
                        {features.mlm && l.pv > 0 ? ` · PV ${num(l.pv)}` : ''}
                      </span>
                      <span className={os.lineTotal}>{won(l.total)}</span>
                    </div>
                  </LineRow>
                ))}
              </div>
            ))}
          </Card>

          <Card title="받는 분">
            <KV
              items={[
                ['이름', o.receiver.name],
                ['연락처', o.receiver.phone],
                ['주소', o.receiver.addr],
                ['배송 메모', o.receiver.memo ?? '-'],
              ]}
            />
          </Card>
        </div>

        <aside className={os.aside}>
          <Card title="결제 내역">
            <SumList
              rows={[
                { label: '상품 합계', value: won(sum.itemsTotal) },
                { label: '배송비', value: won(sum.shipTotal) },
                ...(o.pay.bonus ? [{ label: '보너스·적립금', value: `−${won(o.pay.bonus)}`, kind: 'minus' as const }] : []),
                ...(o.pay.charge ? [{ label: '충전 포인트', value: `−${won(o.pay.charge)}`, kind: 'minus' as const }] : []),
                { label: o.pay.cash ? o.pay.method : '결제', value: won(o.pay.cash), kind: 'total' as const },
              ]}
            />
            {points && !o.pay.cash ? <p className={os.help}>포인트로 전액 결제한 주문입니다.</p> : null}
          </Card>

          <Card title="공제">
            {o.aid?.status === 'ISSUED' ? (
              <p>
                공제번호 <b>{o.aid.no}</b>
              </p>
            ) : o.aid ? (
              <p className={os.warnText}>공제 대기 · 발급되면 문자로 알려 드립니다</p>
            ) : (
              <p className={os.help} style={{ marginTop: 0 }}>
                공제 대상 상품이 없는 주문입니다 (중개 상품은 판매자 정책에 따름).
              </p>
            )}
          </Card>

          <Card title="취소 · 반품">
            {canCancel ? (
              <>
                <p className={os.help} style={{ marginTop: 0 }}>
                  배송 준비 전이라 바로 취소할 수 있습니다. 결제 금액과 포인트를 되돌려 드립니다.
                </p>
                <div className={os.cta}>
                  <button type="button" className={`${os.small} ${os.smallBad}`}>
                    주문 취소 신청
                  </button>
                </div>
              </>
            ) : canReturn ? (
              <>
                <p className={os.help} style={{ marginTop: 0 }}>
                  배송 완료 후 {RETURN_DAYS}일 안에 반품(청약철회)을 신청할 수 있습니다. 구매를 확정하면 판매자 정산
                  {features.mlm ? '과 실적(PV) 반영' : ''}이 시작됩니다.
                </p>
                <div className={os.cta}>
                  <button type="button" className={`${os.small} ${os.smallPri}`}>
                    구매 확정
                  </button>
                  <button type="button" className={`${os.small} ${os.smallBad}`}>
                    반품 신청
                  </button>
                  <button type="button" className={os.small}>
                    교환 문의
                  </button>
                </div>
              </>
            ) : (
              <p className={os.help} style={{ marginTop: 0 }}>
                {o.status === 'PREPARING' || o.status === 'SHIPPING'
                  ? '배송 준비가 시작되어 바로 취소할 수 없습니다. 받으신 뒤 반품을 신청하거나 1:1 문의를 남겨 주세요.'
                  : '신청할 수 있는 항목이 없습니다.'}
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
