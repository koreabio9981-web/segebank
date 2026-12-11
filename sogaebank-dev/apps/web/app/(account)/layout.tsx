// 가입·로그인 영역 (ACC): warm 테마, 휴대폰 우선 화면
import type { ReactNode } from 'react';

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="warm">
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      {children}
    </div>
  );
}
