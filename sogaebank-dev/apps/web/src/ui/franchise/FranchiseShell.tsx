'use client';
/* 분양 시안의 관리자형 틀. 공용 화면 틀(AppShell)과 같은 모양·동작(shell.module.css 공유)을 쓰되,
   메뉴는 분양 영역 것(FR_AREAS)을 읽음. 공용 AreaKey 를 늘리지 않으려고 따로 만듦 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../Icon';
import s from '../shell/shell.module.css';
import { FR_AREAS, type FrArea } from './menus';

function norm(p: string | null): string {
  return (p ?? '/').replace(/\/+$/, '') || '/';
}

export function FranchiseShell({ area, children }: { area: FrArea; children: ReactNode }) {
  const cfg = FR_AREAS[area];
  const path = norm(usePathname());
  const [open, setOpen] = useState(false);
  const [prevPath, setPrevPath] = useState(path);
  const closeRef = useRef<HTMLButtonElement>(null);
  const title = cfg.items.find((i) => i.href === path)?.label ?? cfg.brand;

  // 화면을 옮기면 서랍 닫기
  if (prevPath !== path) {
    setPrevPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div data-theme="premium">
      <a className="skip-link" href="#main">
        본문 바로가기
      </a>
      <div className={s.shell} data-open={open ? 'true' : 'false'}>
        <nav id="side-nav" className={s.side} aria-label={`${cfg.brand} 메뉴`}>
          <div className={s.sideHead}>
            <Link href={cfg.base} className={s.logo}>
              소개뱅크 <span>{cfg.brand}</span>
            </Link>
            <button ref={closeRef} type="button" className={s.sideClose} aria-label="메뉴 닫기" onClick={() => setOpen(false)}>
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className={s.role}>
            <span className={s.roleK}>{cfg.roleLabel}</span>
            <span className={s.roleV}>{cfg.userName}</span>
          </div>
          <div className={s.grp}>
            <div className={s.grpLabel} id={`fr-grp-${area}`}>
              분양 시안
            </div>
            <ul aria-labelledby={`fr-grp-${area}`}>
              {cfg.items.map((it) => (
                <li key={it.href}>
                  <Link href={it.href} className={s.link} aria-current={it.href === path ? 'page' : undefined}>
                    <Icon name={it.icon} size={18} className={s.mi} />
                    <span>{it.label}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/franchise" className={s.link}>
                  <Icon name="book" size={18} className={s.mi} />
                  <span>분양 화면 목차</span>
                </Link>
              </li>
            </ul>
          </div>
          <Link href="/" className={s.sideHome}>
            ← 소개뱅크 몰로 가기
          </Link>
        </nav>
        <div className={s.body}>
          <header className={s.top}>
            <button
              type="button"
              className={s.menuBtn}
              aria-label="메뉴 열기"
              aria-expanded={open}
              aria-controls="side-nav"
              onClick={() => setOpen(!open)}
            >
              <Icon name="menu" size={22} />
            </button>
            <h1 className={s.title}>{title}</h1>
            <div className={s.user}>
              <span className={s.avatar} aria-hidden="true">
                <Icon name="user" size={18} />
              </span>
              <span className={s.userName}>
                <span className="sr-only">로그인 사용자: </span>
                {cfg.userName}
              </span>
            </div>
          </header>
          <main id="main" className={s.main} tabIndex={-1}>
            {children}
          </main>
        </div>
        <nav className={s.tabs} aria-label="하단 메뉴">
          <ul>
            {cfg.tabs.map((t) =>
              t.href ? (
                <li key={t.label}>
                  <Link href={t.href} className={s.tab} aria-current={t.href === path ? 'page' : undefined}>
                    <Icon name={t.icon} size={22} />
                    <span>{t.label}</span>
                  </Link>
                </li>
              ) : (
                <li key={t.label}>
                  <button
                    type="button"
                    className={s.tab}
                    aria-expanded={open}
                    aria-controls="side-nav"
                    data-on={open ? 'true' : 'false'}
                    onClick={() => setOpen(!open)}
                  >
                    <Icon name={t.icon} size={22} />
                    <span>{t.label}</span>
                  </button>
                </li>
              ),
            )}
          </ul>
        </nav>
        <button type="button" className={s.backdrop} aria-label="메뉴 닫기" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} />
      </div>
    </div>
  );
}
