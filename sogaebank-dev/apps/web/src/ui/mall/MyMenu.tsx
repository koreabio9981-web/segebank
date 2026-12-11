/* 마이페이지 메뉴: 하위 화면 링크 (MALL-08 · ACC-15 · MALL-09). "내 쇼핑몰"은 판매원(features.mlm=true 사이트)에게만 */
import { Card } from '../Card';
import { MenuLinks, type MenuItem } from './OrderParts';

export function MyMenu({ distributor }: { distributor: boolean }) {
  const shopping: MenuItem[] = [
    { href: '/mypage/orders', label: '주문 내역', desc: '배송 조회 · 취소·반품', icon: 'receipt' },
    { href: '/mypage/points', label: '내 포인트', desc: '보너스 · 충전 · 내역', icon: 'coins' },
    { href: '/mypage/wish', label: '찜한 상품', icon: 'gift' },
    { href: '/mypage/address', label: '배송지 관리', icon: 'truck' },
    { href: '/mypage/qna', label: '내 문의', desc: '1:1 문의 · 판매자 문의', icon: 'message' },
    { href: '/cart', label: '장바구니', icon: 'cart' },
  ];
  const more: MenuItem[] = [
    { href: '/membership', label: '유료회원·충전', icon: 'wallet' },
    ...(distributor ? [{ href: '/myshop', label: '내 쇼핑몰', icon: 'store' } as MenuItem] : []),
    { href: '/notice', label: '고객센터', desc: '공지 · 자주 묻는 질문', icon: 'bell' },
  ];
  return (
    <Card title="쇼핑">
      <MenuLinks items={shopping} label="쇼핑 메뉴" />
      <div style={{ height: 12 }} />
      <MenuLinks items={more} label="회원 메뉴" />
    </Card>
  );
}
