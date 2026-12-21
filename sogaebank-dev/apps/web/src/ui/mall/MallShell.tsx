/* 몰 레이아웃 (warm 테마). 서버 컴포넌트. viewer: 로그인 사용자(없으면 로그아웃 상태).
   showOffice: 판매원에게만 하단 '오피스' 탭 (features.mlm=true 사이트에서만). mlm: PV 관련 안내 표시 여부 */
import type { ReactNode } from 'react';
import { MALL_CATEGORIES } from './categories';
import { MallFooter } from './MallFooter';
import { MallHeader, type MallViewer } from './MallHeader';
import { MallTabs } from './MallNav';
import s from './mall.module.css';

export function MallShell({
  children,
  showOffice = false,
  categories = MALL_CATEGORIES,
  viewer = null,
  mlm = false,
}: {
  children: ReactNode;
  showOffice?: boolean;
  categories?: readonly string[];
  viewer?: MallViewer | null;
  mlm?: boolean;
}) {
  return (
    <div data-theme="warm">
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <MallHeader categories={categories} viewer={viewer} />
      <main id="main" className={s.wrap} tabIndex={-1}>
        {children}
      </main>
      <MallFooter mlm={mlm} />
      <MallTabs showOffice={showOffice} />
    </div>
  );
}

export function MallBanner({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className={s.banner}>
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </section>
  );
}

/** 상품 카드 뼈대 (불러오는 중 표시용) */
export function ProductSkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <ul className={s.plist} aria-label="상품 불러오는 중" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className={s.pc}>
          <div className={s.thumb} aria-hidden="true" />
          <div className={s.skLine} />
          <div className={`${s.skLine} ${s.skShort}`} />
        </li>
      ))}
    </ul>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className={s.secT}>{children}</h2>;
}
