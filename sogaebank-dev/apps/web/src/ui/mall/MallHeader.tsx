/* 몰 머리글: 로고 · 검색 · 로그인 상태/장바구니 + 카테고리 메뉴. 서버 컴포넌트(로그인 상태는 layout 이 세션으로 읽어 넘김) */
import Link from 'next/link';
import { Suspense } from 'react';
import { Icon } from '../Icon';
import { MALL_CATEGORIES } from './categories';
import { LoginLink, LogoutButton } from './MallAuth';
import { MallMenu } from './MallMenu';
import { CategoryNav } from './MallNav';
import { SearchField, SearchInput } from './SearchBox';
import s from './mall.module.css';

/** 머리글에 보일 로그인 사용자 (본인에게만 보이므로 이름은 가리지 않음) */
export type MallViewer = { name: string };

export function MallHeader({
  cartCount = 0,
  categories = MALL_CATEGORIES,
  viewer = null,
}: {
  cartCount?: number;
  categories?: readonly string[];
  viewer?: MallViewer | null;
}) {
  return (
    <>
      <header className={s.hd}>
        <div className={s.hdIn}>
          <Link href="/" className={s.brand}>
            소개뱅크 <span>몰</span>
          </Link>
          <form className={s.search} role="search" action="/search" method="get">
            <Suspense fallback={<SearchField />}>
              <SearchInput />
            </Suspense>
          </form>
          <nav className={s.util} aria-label="회원 메뉴">
            {viewer ? (
              <>
                <span className={`${s.hello} ${s.utilWide}`} title={`${viewer.name} 님`}>
                  <b>{viewer.name}</b> 님
                </span>
                <Link href="/mypage" className={`${s.utilLink} ${s.utilWide}`}>
                  <Icon name="user" size={20} />
                  <span>마이페이지</span>
                </Link>
                <LogoutButton className={`${s.utilLink} ${s.utilWide}`} />
              </>
            ) : (
              <>
                <LoginLink className={`${s.utilLink} ${s.utilWide}`}>
                  <Icon name="user" size={20} />
                  <span>로그인</span>
                </LoginLink>
                <Link href="/signup" className={`${s.utilLink} ${s.utilWide}`} prefetch={false}>
                  <span>회원가입</span>
                </Link>
              </>
            )}
            <Link href="/cart" className={s.utilLink}>
              <Icon name="cart" size={20} />
              <span className={s.utilText}>장바구니</span>
              <span className={s.badge} aria-label={`담긴 상품 ${cartCount}개`}>
                {cartCount}
              </span>
            </Link>
            <Link href="/seller" className={`${s.utilLink} ${s.utilWide} ${s.utilXl}`}>
              <span>판매자 입점</span>
            </Link>
            <MallMenu viewer={viewer} />
          </nav>
        </div>
      </header>
      <CategoryNav categories={categories} />
    </>
  );
}
