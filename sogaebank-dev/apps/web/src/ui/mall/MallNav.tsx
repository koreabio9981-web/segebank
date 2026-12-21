'use client';
/* 몰의 현재 위치 표시가 필요한 메뉴(카테고리 줄 · 휴대폰 하단 탭) */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from '../Icon';
import s from './mall.module.css';

function usePath(): string {
  const p = usePathname() ?? '/';
  try {
    return decodeURIComponent(p).replace(/\/+$/, '') || '/';
  } catch {
    return p;
  }
}

export function CategoryNav({ categories }: { categories: readonly string[] }) {
  const path = usePath();
  const items = [
    { href: '/', label: '홈' },
    { href: '/category', label: '전체' },
    ...categories.map((c) => ({ href: `/category/${encodeURIComponent(c)}`, label: c, match: `/category/${c}` })),
  ];
  return (
    <nav className={s.nav} aria-label="카테고리">
      <ul className={s.navIn}>
        {items.map((i) => {
          const on = ('match' in i ? i.match : i.href) === path;
          return (
            <li key={i.href}>
              <Link href={i.href} className={s.navLink} aria-current={on ? 'page' : undefined}>
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** 휴대폰 하단 탭: 홈 · 카테고리 · 장바구니 · 마이 (+ 판매원에게만 오피스) */
export function MallTabs({ showOffice = false }: { showOffice?: boolean }) {
  const path = usePath();
  const tabs: { href: string; label: string; icon: IconName; prefix?: boolean }[] = [
    { href: '/', label: '홈', icon: 'home' },
    { href: '/category', label: '카테고리', icon: 'grid', prefix: true },
    { href: '/cart', label: '장바구니', icon: 'cart' },
    { href: '/mypage', label: '마이', icon: 'user', prefix: true },
  ];
  if (showOffice) tabs.push({ href: '/office', label: '오피스', icon: 'briefcase' });
  return (
    <nav className={s.tabs} aria-label="하단 메뉴">
      <ul>
        {tabs.map((t) => {
          const on = t.href === path || (t.prefix === true && path.startsWith(t.href + '/'));
          return (
            <li key={t.href}>
              <Link href={t.href} className={s.tab} aria-current={on ? 'page' : undefined}>
                <Icon name={t.icon} size={22} />
                <span>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
