import type { Metadata } from 'next';
import Link from 'next/link';
import { MOCK_ORDERS, productOf, type OrderStatus } from '@/mock/mall';
import { ButtonLink } from '@/ui/Button';
import { Empty, PageHead, SampleNote, Tabs, won } from '@/ui/kit';
import { firstParam } from '@/ui/mall/format';
import { BackLink, StatusBadge, os } from '@/ui/mall/OrderParts';
import { sampleCtx } from '../../_sample/ctx';

export const metadata: Metadata = { title: '주문 내역', robots: { index: false } };

type TabDef = { key: string; label: string; statuses: OrderStatus[] | null };
const ALL: TabDef = { key: 'all', label: '전체', statuses: null };
const TABS: TabDef[] = [
  ALL,
  { key: 'paid', label: '결제완료', statuses: ['PAID', 'PREPARING'] },
  { key: 'ship', label: '배송중', statuses: ['SHIPPING'] },
  { key: 'done', label: '배송완료', statuses: ['DELIVERED'] },
  { key: 'confirmed', label: '구매확정', statuses: ['CONFIRMED'] },
  { key: 'cancel', label: '취소·반품', statuses: ['CANCELLED', 'RETURN_REQ', 'RETURNED'] },
];

type Props = { searchParams: Promise<{ s?: string | string[] }> };

// MALL-08 마이페이지 · 주문 내역 (시안: 예시 주문). 회원만
export default async function MyOrdersPage({ searchParams }: Props) {
  const key = firstParam((await searchParams).s) ?? 'all';
  await sampleCtx(`/mypage/orders${key === 'all' ? '' : `?s=${encodeURIComponent(key)}`}`);
  const tab = TABS.find((t) => t.key === key) ?? ALL;
  const rows = tab.statuses ? MOCK_ORDERS.filter((o) => tab.statuses?.includes(o.status)) : MOCK_ORDERS;

  return (
    <div className={os.page}>
      <SampleNote screen="MALL-08" />
      <BackLink href="/mypage">마이페이지</BackLink>
      <PageHead title="주문 내역" desc="최근 주문이 위에 보입니다. 주문번호를 누르면 상세를 볼 수 있습니다." />
      <Tabs
        items={TABS.map((t) => ({ label: t.label, href: t.key === 'all' ? '/mypage/orders' : `/mypage/orders?s=${t.key}` }))}
        active={tab.label}
      />

      {rows.length ? (
        <ul className={os.orders}>
          {rows.map((o) => {
            const first = productOf(o.items[0]?.productId ?? 0);
            const itemsTotal = o.items.reduce((a, i) => a + i.price * i.qty, 0);
            return (
              <li key={o.no} className={os.oc}>
                <div className={os.ocHead}>
                  <Link href={`/mypage/orders/${o.no}`} className={os.ocNo}>
                    {o.no}
                  </Link>
                  <span>
                    <StatusBadge status={o.status} />
                    {o.aid?.status === 'REQUESTED' ? <span className={os.warnText}> 공제 대기</span> : null}
                  </span>
                </div>
                <div className={os.line}>
                  <div className={os.thumb}>
                    <img src={first.image} alt="" width={64} height={64} loading="lazy" decoding="async" />
                  </div>
                  <div className={os.lineBody}>
                    <span className={os.lineName}>
                      {first.name}
                      {o.items.length > 1 ? ` 외 ${o.items.length - 1}건` : ''}
                    </span>
                    <span className={os.meta}>
                      {o.date} · 상품 {won(itemsTotal)}
                    </span>
                    <span className={os.meta}>{o.tracking ? `${o.courier} ${o.tracking}` : '송장 -'}</span>
                  </div>
                </div>
                <div className={os.ocActs}>
                  <Link href={`/mypage/orders/${o.no}`} className={os.small}>
                    주문 상세
                  </Link>
                  {o.status === 'SHIPPING' || o.status === 'DELIVERED' ? (
                    <Link href={`/mypage/orders/${o.no}#track`} className={os.small}>
                      배송 조회
                    </Link>
                  ) : null}
                  {o.status === 'DELIVERED' ? (
                    <button type="button" className={`${os.small} ${os.smallPri}`}>
                      구매 확정
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <>
          <Empty title="내역이 없습니다" />
          <p style={{ textAlign: 'center' }}>
            <ButtonLink href="/" variant="ghost">
              쇼핑하러 가기
            </ButtonLink>
          </p>
        </>
      )}
    </div>
  );
}
