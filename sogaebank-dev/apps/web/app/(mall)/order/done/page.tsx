import type { Metadata } from 'next';
import { MOCK_ORDERS } from '@/mock/mall';
import { ButtonLink } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Icon } from '@/ui/Icon';
import { Empty, SampleNote, num, won } from '@/ui/kit';
import { firstParam } from '@/ui/mall/format';
import { InfoBox, SumList, os } from '@/ui/mall/OrderParts';
import { summarize } from '@/ui/mall/orderMath';
import { sampleCtx } from '../../_sample/ctx';

export const metadata: Metadata = { title: '주문 완료', robots: { index: false } };

type Props = { searchParams: Promise<{ no?: string | string[] }> };

// MALL-07 주문 완료 (시안: 예시 주문). 주문한 회원 본인만. ?no=주문번호 (없으면 첫 예시 주문)
export default async function OrderDonePage({ searchParams }: Props) {
  const no = firstParam((await searchParams).no) ?? 'O-26121101';
  const { features } = await sampleCtx(`/order/done?no=${encodeURIComponent(no)}`);
  const o = MOCK_ORDERS.find((x) => x.no === no);

  if (!o) {
    return (
      <div className={os.narrow}>
        <SampleNote screen="MALL-07" />
        <Card>
          <Empty title="주문을 찾을 수 없습니다" />
          <div className={os.cta}>
            <ButtonLink href="/" variant="ghost">
              홈으로
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  const sum = summarize(o.items.map((i) => ({ productId: i.productId, qty: i.qty, price: i.price, option: i.option })));
  const points = o.pay.bonus + o.pay.charge + o.pay.earningsWon;

  return (
    <div className={os.narrow}>
      <SampleNote screen="MALL-07" />
      <Card>
        <div className={os.done}>
          <div className={os.doneIcon}>
            <Icon name="check" size={28} />
          </div>
          <h1>주문이 완료되었습니다</h1>
          <p className={os.orderNo}>
            주문번호 <b>{o.no}</b>
          </p>
        </div>
      </Card>

      {o.aid?.status === 'ISSUED' ? (
        <InfoBox tone="ok">
          <p>
            <b>소비자피해보상보험(공제) 가입 거래입니다.</b>
          </p>
          <p>
            공제번호 <b>{o.aid.no}</b> · ○○공제조합(예시) · 문자로도 보내 드렸습니다.
          </p>
          {sum.marketplaceTotal > 0 ? (
            <p className={os.help}>
              공제 대상 금액 {won(sum.pointable)} (중개 상품 제외). 중개(오픈마켓) 상품은 공제 대상 여부가 판매자 정책에 따릅니다.
            </p>
          ) : null}
        </InfoBox>
      ) : o.aid ? (
        <InfoBox tone="warn">
          <p>공제번호를 발급하고 있습니다. 발급되면 문자로 알려 드리고 마이페이지 주문 내역에서도 확인할 수 있습니다.</p>
        </InfoBox>
      ) : null}

      <Card title="결제 내역">
        <SumList
          rows={[
            { label: `상품 ${sum.count}개`, value: won(sum.itemsTotal) },
            { label: '배송비', value: won(sum.shipTotal) },
            ...(points ? [{ label: '포인트 사용', value: `−${won(points)}`, kind: 'minus' as const }] : []),
            { label: o.pay.cash ? o.pay.method : '나머지 결제', value: won(o.pay.cash), kind: 'total' as const },
          ]}
        />
        {features.mlm && sum.pv > 0 ? <p className={os.help}>적립 예정 PV {num(sum.pv)} · 구매 확정 후 실적에 반영됩니다.</p> : null}
        <p className={os.help}>
          받는 분 {o.receiver.name} · {o.receiver.addr}
        </p>
      </Card>

      <div className={os.cta}>
        <ButtonLink href="/mypage/orders">주문 내역 보기</ButtonLink>
        <ButtonLink href="/" variant="ghost">
          쇼핑 계속하기
        </ButtonLink>
      </div>
    </div>
  );
}
