/* 사이드 메뉴형 레이아웃 (오피스 · 판매자센터 · 관리자). 서버 컴포넌트. */
import type { ReactNode } from 'react';
import type { AreaKey } from '../nav/menus';
import { BottomTabs, ShellProvider, SideNav, TopBar } from './ShellChrome';
import s from './shell.module.css';

export function AppShell({ area, children }: { area: AreaKey; children: ReactNode }) {
  return (
    <div data-theme="premium">
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <ShellProvider area={area}>
        <SideNav />
        <div className={s.body}>
          <TopBar />
          <main id="main" className={s.main} tabIndex={-1}>
            {children}
          </main>
        </div>
        <BottomTabs />
      </ShellProvider>
    </div>
  );
}
