/* 분양 시안 영역의 메뉴 정의. 공용 menus.ts(AreaKey)를 건드리지 않으려고 따로 둠.
   실제 개발에서는 로그인한 사람의 권한(seller / platform_admin / 업체 admin)으로 영역을 나눔 */
import type { IconName } from '../Icon';

export type FrArea = 'seller' | 'platform' | 'partner';

export interface FrItem {
  href: string;
  label: string;
  screen?: string;
  icon: IconName;
}

export interface FrAreaConfig {
  brand: string;
  base: string;
  roleLabel: string;
  userName: string;
  items: FrItem[];
  tabs: { label: string; icon: IconName; href?: string }[];
}

export const FR_AREAS: Record<FrArea, FrAreaConfig> = {
  seller: {
    brand: '판매자센터',
    base: '/franchise/seller/apply',
    roleLabel: '판매자 · 분양 B',
    userName: '그린팜 스토어 (예시)',
    items: [
      { href: '/franchise/seller/apply', label: '독립몰 신청·상태', screen: 'SEL-20', icon: 'store' },
      { href: '/franchise/seller/design', label: '독립몰 꾸미기', screen: 'SEL-21', icon: 'pen' },
      { href: '/franchise/store/b', label: '내 독립몰 보기', screen: 'SF-03', icon: 'external' },
    ],
    tabs: [
      { label: '신청·상태', icon: 'store', href: '/franchise/seller/apply' },
      { label: '꾸미기', icon: 'pen', href: '/franchise/seller/design' },
      { label: '목차', icon: 'list', href: '/franchise' },
      { label: '메뉴', icon: 'grid' },
    ],
  },
  platform: {
    brand: '플랫폼 본사',
    base: '/franchise/platform',
    roleLabel: '본사 최고관리자 · 분양 C',
    userName: '본사 운영자 (예시)',
    items: [
      { href: '/franchise/platform', label: '분양 업체 목록', screen: 'PLT-01', icon: 'list' },
      { href: '/franchise/platform/create', label: '분양 사이트 생성', screen: 'PLT-04', icon: 'briefcase' },
      { href: '/franchise/platform/plans', label: '요금제·청구', screen: 'PLT-02', icon: 'receipt' },
      { href: '/franchise/platform/domains', label: '도메인·인증서', screen: 'PLT-03', icon: 'globe' },
    ],
    tabs: [
      { label: '업체', icon: 'list', href: '/franchise/platform' },
      { label: '청구', icon: 'receipt', href: '/franchise/platform/plans' },
      { label: '도메인', icon: 'globe', href: '/franchise/platform/domains' },
      { label: '메뉴', icon: 'grid' },
    ],
  },
  partner: {
    brand: '업체 관리자',
    base: '/franchise/partner',
    roleLabel: '분양 C 업체 관리자',
    userName: '헬스플러스 몰 (예시)',
    items: [
      { href: '/franchise/partner', label: '업체 관리자 홈', screen: 'C-01', icon: 'dashboard' },
      { href: '/franchise/partner/settings', label: '업체 설정·PG', screen: 'C-02', icon: 'settings' },
      { href: '/franchise/store/c', label: '내 쇼핑몰 보기', screen: 'C-03', icon: 'external' },
    ],
    tabs: [
      { label: '홈', icon: 'dashboard', href: '/franchise/partner' },
      { label: '설정', icon: 'settings', href: '/franchise/partner/settings' },
      { label: '목차', icon: 'list', href: '/franchise' },
      { label: '메뉴', icon: 'grid' },
    ],
  },
};
