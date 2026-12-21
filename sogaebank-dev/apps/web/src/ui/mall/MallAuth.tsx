'use client';
/* 몰 머리글·메뉴의 로그인 링크(현재 위치를 next 로 붙임)와 로그아웃 단추 */
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, useState, type ReactNode } from 'react';
import { loginHref } from './format';

type LinkProps = { className?: string; children: ReactNode; onClick?: () => void };

function PathOnlyLoginLink(p: LinkProps) {
  const path = usePathname() ?? '/';
  return (
    <Link href={loginHref(path)} className={p.className} onClick={p.onClick} prefetch={false}>
      {p.children}
    </Link>
  );
}

function FullLoginLink(p: LinkProps) {
  const path = usePathname() ?? '/';
  const qs = useSearchParams()?.toString();
  return (
    <Link href={loginHref(qs ? `${path}?${qs}` : path)} className={p.className} onClick={p.onClick} prefetch={false}>
      {p.children}
    </Link>
  );
}

export function LoginLink(p: LinkProps) {
  return (
    <Suspense fallback={<PathOnlyLoginLink {...p} />}>
      <FullLoginLink {...p} />
    </Suspense>
  );
}

/** POST /api/auth/logout 후 화면 새로고침 (로그인이 필요한 화면이면 서버가 로그인 화면으로 보냄) */
export function LogoutButton({ className, children = '로그아웃' }: { className?: string; children?: ReactNode }) {
  const [busy, setBusy] = useState(false);
  async function logout() {
    if (busy) return;
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', cache: 'no-store' });
      window.location.reload();
    } catch {
      setBusy(false);
      window.alert('로그아웃하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.');
    }
  }
  return (
    <button type="button" className={className} onClick={logout} disabled={busy} aria-busy={busy || undefined}>
      {children}
    </button>
  );
}
