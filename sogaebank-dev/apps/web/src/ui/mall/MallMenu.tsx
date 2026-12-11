'use client';
/* 휴대폰 메뉴(서랍): 로그인 상태 · 마이페이지 · 로그아웃 · 장바구니 · 판매자 입점. PC 에서는 단추가 숨겨짐 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';
import { LoginLink, LogoutButton } from './MallAuth';
import type { MallViewer } from './MallHeader';
import s from './mall.module.css';

export function MallMenu({ viewer }: { viewer: MallViewer | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const closeRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  // 화면을 옮기면 닫기
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (open) {
      closeRef.current?.focus();
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setOpen(false);
      };
      window.addEventListener('keydown', onKey);
      wasOpen.current = true;
      return () => window.removeEventListener('keydown', onKey);
    }
    if (wasOpen.current) openRef.current?.focus();
    wasOpen.current = false;
  }, [open]);

  const close = () => setOpen(false);
  return (
    <>
      <button
        ref={openRef}
        type="button"
        className={`${s.utilLink} ${s.menuBtn}`}
        aria-label="메뉴 열기"
        aria-expanded={open}
        aria-controls="mall-menu"
        onClick={() => setOpen(true)}
      >
        <Icon name="menu" size={22} />
      </button>
      <div className={s.drawerWrap} data-open={open ? 'true' : 'false'} hidden={!open}>
        <button type="button" className={s.drawerBack} aria-label="메뉴 닫기" tabIndex={-1} onClick={close} />
        <div id="mall-menu" className={s.drawer} role="dialog" aria-modal="true" aria-label="메뉴">
          <div className={s.drawerHd}>
            <p className={s.drawerWho}>
              {viewer ? (
                <>
                  <b>{viewer.name}</b> 님
                </>
              ) : (
                '로그인하고 쇼핑을 시작하세요'
              )}
            </p>
            <button ref={closeRef} type="button" className={s.drawerClose} aria-label="메뉴 닫기" onClick={close}>
              <Icon name="close" size={22} />
            </button>
          </div>
          <div className={s.drawerAuth}>
            {viewer ? (
              <>
                <Link href="/mypage" className={s.drawerBtn} onClick={close}>
                  마이페이지
                </Link>
                <LogoutButton className={`${s.drawerBtn} ${s.drawerGhost}`} />
              </>
            ) : (
              <>
                <LoginLink className={s.drawerBtn} onClick={close}>
                  로그인
                </LoginLink>
                <Link href="/signup" className={`${s.drawerBtn} ${s.drawerGhost}`} onClick={close} prefetch={false}>
                  회원가입
                </Link>
              </>
            )}
          </div>
          <ul className={s.drawerList}>
            <li>
              <Link href="/category" onClick={close}>
                <Icon name="grid" size={20} />
                전체 상품
              </Link>
            </li>
            <li>
              <Link href="/cart" onClick={close}>
                <Icon name="cart" size={20} />
                장바구니
              </Link>
            </li>
            <li>
              <Link href="/seller" onClick={close}>
                <Icon name="store" size={20} />
                판매자 입점
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}
