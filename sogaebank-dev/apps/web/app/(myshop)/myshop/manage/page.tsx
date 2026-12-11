import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon, type IconName } from '@/ui/Icon';
import { Badge, num, won, SampleNote } from '@/ui/kit';
import { SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { GUEST_HREF, MONTH, SHOP, TODAY } from '@/mock/myshop';

export const metadata: Metadata = { title: '내 쇼핑몰 관리' };

const QUICK: { href: string; label: string; icon: IconName }[] = [
  { href: GUEST_HREF, label: '미리보기', icon: 'store' },
  { href: '/myshop/open/3', label: '꾸미기', icon: 'pen' },
  { href: '/myshop/items', label: '진열 상품', icon: 'package' },
  { href: '/myshop/open/done', label: '공유', icon: 'external' },
];

export default function ManagePage() {
  return (
    <ShopPage title="내 쇼핑몰 관리" wide>
      <SampleNote screen="SHOP-08" />
      <SBox>
        <div className={ss.shopHead}>
          <span className={ss.avatar}>
            <Icon name="user" size={26} />
          </span>
          <div>
            <b>{SHOP.title}</b>
            <Link href={GUEST_HREF}>{SHOP.host}</Link>
          </div>
          <Badge tone="ok">운영 중</Badge>
        </div>
      </SBox>
      <div className={ss.kpis} aria-label="오늘 현황">
        <div>
          <span>오늘 방문</span>
          <b>{num(TODAY.visits)}</b>
        </div>
        <div>
          <span>오늘 주문</span>
          <b>{num(TODAY.orders)}</b>
        </div>
        <div>
          <span>새 가입</span>
          <b>{num(TODAY.signups)}</b>
        </div>
      </div>
      <div className={ss.split}>
        <SBox title={`이번 달 개인몰 실적 · ${MONTH.label}`}>
          <div className={ss.perf}>
            <div className={ss.perfRow}>
              <span>소비자 회원 구매 · 내 실적</span>
              <b>
                {won(MONTH.consumer.amount)} · PV {num(MONTH.consumer.pv)}
              </b>
            </div>
            <div className={`${ss.perfRow} ${ss.perfTotal}`}>
              <span>내 실적 합계</span>
              <b>PV {num(MONTH.consumer.pv)}</b>
            </div>
            <div className={`${ss.perfRow} ${ss.perfRef}`}>
              <span>판매원 회원 구매 (참고 · 주인 실적 아님)</span>
              <b>
                {won(MONTH.distributorRef.amount)} · PV {num(MONTH.distributorRef.pv)}
              </b>
            </div>
            <Link href="/myshop/stats" className={ss.more}>
              자세히 →
            </Link>
          </div>
        </SBox>
        <div>
          <nav className={ss.quick} aria-label="바로가기">
            {QUICK.map((q) => (
              <Link key={q.label} href={q.href}>
                <Icon name={q.icon} size={22} />
                {q.label}
              </Link>
            ))}
          </nav>
          <p className={ss.note}>
            구매 확정분 기준 · {MONTH.asOf} 기준. 개설일 {SHOP.openedAt}. <Link href="/myshop/open/1">주소 바꾸기 (30일에 1번)</Link>
          </p>
        </div>
      </div>
    </ShopPage>
  );
}
