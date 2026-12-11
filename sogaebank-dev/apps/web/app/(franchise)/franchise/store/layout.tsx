import Link from 'next/link';
import type { ReactNode } from 'react';
import s from './store-layout.module.css';

// 손님 화면(SF-03 · C-03) 묶음. 몰과 같은 warm 바탕 위에 각 화면의 업체 머리말(StoreFront)이 그대로 보임.
// 맨 위 얇은 띠는 시안 안내용이며 실제 손님 화면에는 없음
export default function FrStoreLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="warm" className={s.wrap}>
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <div className={s.bar}>
        <span>손님 화면 시안 · 실제 화면에는 이 띠가 없습니다</span>
        <Link href="/franchise">분양 화면 목차</Link>
      </div>
      <main id="main" tabIndex={-1} className={s.main}>
        {children}
      </main>
    </div>
  );
}
