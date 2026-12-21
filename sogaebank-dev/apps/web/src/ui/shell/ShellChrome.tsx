'use client';
/* 사이드 메뉴형 영역의 화면 틀(클라이언트 부분): 현재 경로 표시(aria-current), 휴대폰 서랍 메뉴, 하단 탭.
   데이터는 menus.ts 에서 영역 키로 읽음(서버에서 함수·아이콘을 넘기지 않기 위해). */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../Icon';
import { AREAS, findItem, type AreaKey } from '../nav/menus';
import s from './shell.module.css';

interface Ctx {
  area: AreaKey;
  open: boolean;
  setOpen: (v: boolean) => void;
}
const ShellCtx = createContext<Ctx | null>(null);
function useShell(): Ctx {
  const c = useContext(ShellCtx);
  if (!c) throw new Error('ShellChrome 컴포넌트는 ShellProvider 안에서만 씁니다');
  return c;
}

function norm(p: string | null): string {
  if (!p) return '/';
  let d = p;
  try {
    d = decodeURIComponent(p);
  } catch {
    /* 그대로 */
  }
  return d.replace(/\/+$/, '') || '/';
}

export function ShellProvider({ area, children }: { area: AreaKey; children: ReactNode }) {
  const [open, setOpenState] = useState(false);
  const pathname = usePathname();
  const setOpen = useCallback((v: boolean) => setOpenState(v), []);

  // 화면을 옮기면 서랍 닫기
  useEffect(() => {
    setOpenState(false);
  }, [pathname]);

  // Esc 로 닫기
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenState(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <ShellCtx.Provider value={{ area, open, setOpen }}>
      <div className={s.shell} data-open={open ? 'true' : 'false'}>
        {children}
        <button type="button" className={s.backdrop} aria-label="메뉴 닫기" tabIndex={open ? 0 : -1} onClick={() => setOpenState(false)} />
      </div>
    </ShellCtx.Provider>
  );
}

export function SideNav() {
  const { area, open, setOpen } = useShell();
  const cfg = AREAS[area];
  const path = norm(usePathname());
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  return (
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
      {cfg.groups.map((g) => (
        <div key={g.label} className={s.grp}>
          <div className={s.grpLabel} id={`grp-${area}-${g.label}`}>
            {g.label}
          </div>
          <ul aria-labelledby={`grp-${area}-${g.label}`}>
            {g.items.map((it) => {
              const on = it.href === path;
              return (
                <li key={it.href + it.label}>
                  <Link href={it.href} className={s.link} aria-current={on ? 'page' : undefined}>
                    <Icon name={it.icon ?? 'chevronRight'} size={18} className={s.mi} />
                    <span>{it.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <Link href="/" className={s.sideHome}>
        ← 소개뱅크 몰로 가기
      </Link>
    </nav>
  );
}

export function TopBar() {
  const { area, open, setOpen } = useShell();
  const cfg = AREAS[area];
  const path = norm(usePathname());
  const title = findItem(area, path)?.label ?? cfg.brand;
  return (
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
  );
}

export function BottomTabs() {
  const { area, open, setOpen } = useShell();
  const cfg = AREAS[area];
  const path = norm(usePathname());
  return (
    <nav className={s.tabs} aria-label="하단 메뉴">
      <ul>
        {cfg.tabs.map((t) => {
          if (!t.href) {
            return (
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
            );
          }
          const on = t.href === path;
          return (
            <li key={t.label}>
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
