/* 사이드 메뉴형 영역(오피스 · 판매자센터 · 관리자)의 메뉴 정의.
   화면 ID 는 reference/screens/02~04 기준. 오피스 메뉴 순서는 기존 회원이 익숙한 흐름(SMART79 순서)을 그대로 따름:
   매출 → 쇼핑몰 → 출금 → 수당 → 계보도 → 내 정보. 디자인·문구는 소개뱅크 시안 것. */
import type { IconName } from '../Icon';

export type AreaKey = 'office' | 'seller' | 'admin';

export interface NavItem {
  href: string;
  label: string;
  /** 화면 ID (예: OFF-02). 영역 밖으로 나가는 링크는 없음 */
  screen?: string;
  icon?: IconName;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** 휴대폰 하단 탭. href 가 없으면 '메뉴' 버튼(서랍 열기) */
export interface TabItem {
  label: string;
  icon: IconName;
  href?: string;
}

export interface AreaConfig {
  key: AreaKey;
  /** 로고 옆 강조 글자 (소개뱅크 <span>오피스</span>) */
  brand: string;
  base: string;
  /** 사용자 표시 자리 (로그인 연동 전 예시) */
  roleLabel: string;
  userName: string;
  groups: NavGroup[];
  tabs: TabItem[];
}

const office: AreaConfig = {
  key: 'office',
  brand: '오피스',
  base: '/office',
  roleLabel: '회원 · 판매원',
  userName: '홍길동 (예시)',
  groups: [
    {
      label: '메뉴',
      items: [
        { href: '/office', label: '오피스 홈', screen: 'OFF-01', icon: 'home' },
        { href: '/office/sales', label: '매출 내역', screen: 'OFF-02', icon: 'receipt' },
        { href: '/', label: '쇼핑몰', icon: 'store' },
        { href: '/office/withdrawals', label: '출금 내역', screen: 'OFF-06', icon: 'wallet' },
        { href: '/office/withdraw', label: '출금 신청', screen: 'OFF-06', icon: 'banknote' },
        { href: '/office/bonus', label: '수당 내역', screen: 'OFF-03', icon: 'gift' },
        { href: '/office/tree', label: '추천 관계도', screen: 'OFF-08', icon: 'network' },
        { href: '/office/profile', label: '개인정보 보기', screen: 'OFF-14', icon: 'user' },
        { href: '/office/profile-edit', label: '개인정보 수정', screen: 'OFF-15', icon: 'pen' },
        { href: '/office/password', label: '비밀번호 변경', screen: 'OFF-16', icon: 'key' },
        { href: '/office/bank', label: '금융정보 수정', screen: 'OFF-17', icon: 'idcard' },
        { href: '/office/language', label: '언어 변환', icon: 'globe' },
        { href: '/office/logout', label: '로그아웃', icon: 'logout' },
      ],
    },
    {
      label: '소개뱅크 추가 기능',
      items: [
        { href: '/office/wallet', label: '내 포인트 지갑', screen: 'OFF-06', icon: 'wallet' },
        { href: '/office/daily', label: '일별 정산', screen: 'OFF-04', icon: 'chart' },
        { href: '/office/rank', label: '내 직급 · 수당 자격', screen: 'OFF-05', icon: 'award' },
        { href: '/office/binary', label: '바이너리 계보도', screen: 'OFF-07', icon: 'network' },
        { href: '/office/team', label: '마이팀 정보', screen: 'OFF-09', icon: 'users' },
        { href: '/office/register', label: '판매원 등록', screen: 'OFF-10', icon: 'userPlus' },
        { href: '/office/card', label: '판매원 등록증', screen: 'OFF-11', icon: 'idcard' },
        { href: '/office/rules', label: '수당 기준서 보기', screen: 'OFF-12', icon: 'book' },
        { href: '/office/notice', label: '공지사항', screen: 'OFF-18', icon: 'bell' },
        { href: '/office/qna', label: '1:1 문의', screen: 'OFF-19', icon: 'message' },
        { href: '/office/leave', label: '판매원 탈퇴', screen: 'OFF-13', icon: 'userMinus' },
      ],
    },
    {
      label: '내 쇼핑몰',
      items: [
        { href: '/myshop', label: '내 쇼핑몰 소개', screen: 'SHOP-01', icon: 'store' },
        { href: '/myshop/manage', label: '내 쇼핑몰 관리', screen: 'SHOP-08', icon: 'settings' },
        { href: '/myshop/items', label: '진열 상품', screen: 'SHOP-09', icon: 'package' },
        { href: '/myshop/stats', label: '개인몰 실적', screen: 'SHOP-10', icon: 'chart' },
      ],
    },
  ],
  tabs: [
    { label: '매출', icon: 'receipt', href: '/office/sales' },
    { label: '수당', icon: 'gift', href: '/office/bonus' },
    { label: '출금', icon: 'wallet', href: '/office/withdrawals' },
    { label: '메뉴', icon: 'grid' },
    { label: '내 정보', icon: 'user', href: '/office/profile' },
  ],
};

const seller: AreaConfig = {
  key: 'seller',
  brand: '판매자센터',
  base: '/seller',
  roleLabel: '판매자',
  userName: '예시상회',
  groups: [
    { label: '판매 현황', items: [{ href: '/seller', label: '판매자 홈', screen: 'SEL-03', icon: 'dashboard' }] },
    {
      label: '상품',
      items: [
        { href: '/seller/products', label: '상품 목록', screen: 'SEL-04', icon: 'package' },
        { href: '/seller/add', label: '상품 개별 등록', screen: 'SEL-05', icon: 'pen' },
        { href: '/seller/bulk', label: '상품 일괄 등록', screen: 'SEL-06', icon: 'list' },
      ],
    },
    {
      label: '주문 · 정산',
      items: [
        { href: '/seller/orders', label: '주문 · 배송 관리', screen: 'SEL-07', icon: 'truck' },
        { href: '/seller/settle', label: '정산 내역', screen: 'SEL-08', icon: 'banknote' },
      ],
    },
    {
      label: '고객 · 설정',
      items: [
        { href: '/seller/qna', label: '상품 문의', screen: 'SEL-09', icon: 'message' },
        { href: '/seller/info', label: '판매자 정보', screen: 'SEL-10', icon: 'store' },
        { href: '/seller/notice', label: '판매자 공지', screen: 'SEL-11', icon: 'bell' },
      ],
    },
  ],
  tabs: [
    { label: '홈', icon: 'dashboard', href: '/seller' },
    { label: '상품', icon: 'package', href: '/seller/products' },
    { label: '주문', icon: 'truck', href: '/seller/orders' },
    { label: '메뉴', icon: 'grid' },
    { label: '정산', icon: 'banknote', href: '/seller/settle' },
  ],
};

const admin: AreaConfig = {
  key: 'admin',
  brand: '관리자',
  base: '/admin',
  roleLabel: '관리자',
  userName: '운영자 (예시)',
  groups: [
    { label: '운영', items: [{ href: '/admin', label: '관리자 대시보드', screen: 'ADM-01', icon: 'dashboard' }] },
    {
      label: '판매자',
      items: [
        { href: '/admin/seller-approve', label: '판매자 입점 승인', screen: 'ADM-02', icon: 'check' },
        { href: '/admin/sellers', label: '판매자 목록', screen: 'ADM-03', icon: 'store' },
        { href: '/admin/seller-settle', label: '판매자 정산', screen: 'ADM-04', icon: 'banknote' },
      ],
    },
    {
      label: '상품 · 주문',
      items: [
        { href: '/admin/products', label: '전체 상품', screen: 'ADM-05', icon: 'package' },
        { href: '/admin/categories', label: '카테고리', screen: 'ADM-06', icon: 'tag' },
        { href: '/admin/orders', label: '전체 주문', screen: 'ADM-07', icon: 'receipt' },
        { href: '/admin/damaged', label: '파손 반품 보관', screen: 'ADM-20', icon: 'archive' },
      ],
    },
    {
      label: '회원 · 수당',
      items: [
        { href: '/admin/members', label: '회원 관리', screen: 'ADM-08', icon: 'users' },
        { href: '/admin/tree', label: '계보도', screen: 'ADM-09', icon: 'network' },
        { href: '/admin/bonus', label: '수당 정산 (일간·월말)', screen: 'ADM-10', icon: 'gift' },
        { href: '/admin/withdrawals', label: '출금 승인 · 배치', screen: 'ADM-11', icon: 'coins' },
      ],
    },
    {
      label: '정책',
      items: [
        { href: '/admin/sales-mode', label: '판매 방식 설정', screen: 'ADM-12', icon: 'settings' },
        { href: '/admin/bonus-plan', label: '수당 규정 버전', screen: 'ADM-13', icon: 'book' },
        { href: '/admin/membership', label: '유료회원 설정', screen: 'ADM-14', icon: 'idcard' },
        { href: '/admin/points', label: '포인트 관리', screen: 'ADM-15', icon: 'wallet' },
        { href: '/admin/shops', label: '분양몰 관리', screen: 'ADM-16', icon: 'store' },
      ],
    },
    {
      label: '게시판 · 설정',
      items: [
        { href: '/admin/notice', label: '공지 관리', screen: 'ADM-17', icon: 'bell' },
        { href: '/admin/qna', label: '문의 관리', screen: 'ADM-18', icon: 'message' },
        { href: '/admin/settings', label: '운영 설정', screen: 'ADM-19', icon: 'settings' },
      ],
    },
  ],
  tabs: [
    { label: '대시보드', icon: 'dashboard', href: '/admin' },
    { label: '주문', icon: 'package', href: '/admin/orders' },
    { label: '출금', icon: 'coins', href: '/admin/withdrawals' },
    { label: '메뉴', icon: 'grid' },
    { label: '회원', icon: 'users', href: '/admin/members' },
  ],
};

export const AREAS: Record<AreaKey, AreaConfig> = { office, seller, admin };

/** 영역 안의 하위 화면(slug) 목록 — 자리표시 페이지의 generateStaticParams 용 */
export function areaSlugs(area: AreaKey): string[] {
  const { base, groups } = AREAS[area];
  return groups
    .flatMap((g) => g.items)
    .map((i) => i.href)
    .filter((h) => h.startsWith(base + '/'))
    .map((h) => h.slice(base.length + 1));
}

/** 경로에 해당하는 메뉴 항목 (없으면 undefined) */
export function findItem(area: AreaKey, pathname: string): NavItem | undefined {
  const items = AREAS[area].groups.flatMap((g) => g.items);
  const path = pathname.replace(/\/+$/, '') || '/';
  return items.find((i) => i.href === path);
}
