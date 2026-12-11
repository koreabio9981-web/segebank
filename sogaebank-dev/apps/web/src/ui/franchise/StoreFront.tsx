/* 분양 손님 화면 (B 독립몰 · C 업체 몰) 공통 틀. 서버 컴포넌트.
   브랜드 색은 이 부품이 정하지 않고, 화면 CSS 모듈이 넘기는 brandClass 안의 --brand / --brand-ink / --brand-text 로 받음.
   상품 사진·이름·판매가만 보이며, 화면 폭(컨테이너 폭)에 따라 4열 → 2열 */
import type { ReactNode } from 'react';
import type { StoreItem } from '@/mock/franchise';
import s from './store.module.css';

export function StoreFront({
  variant,
  brandClass,
  name,
  intro,
  menus,
  banner,
  bannerSub,
  items,
  footer,
  search,
  cart = 0,
  headingLevel = 1,
}: {
  variant: 'b' | 'c';
  brandClass?: string;
  name: string;
  intro?: string;
  menus: string[];
  banner: string;
  bannerSub: string;
  items: StoreItem[];
  footer: ReactNode;
  /** C형 검색칸 자리표시 */
  search?: string;
  cart?: number;
  /** 미리보기 틀 안에서는 2 */
  headingLevel?: 1 | 2;
}) {
  const H = headingLevel === 1 ? 'h1' : 'h2';
  return (
    <div className={`${s.store} ${brandClass ?? ''}`} data-variant={variant}>
      <header className={s.head}>
        <div className={s.headIn}>
          <div className={s.brand}>
            <span className={s.logoMark} aria-hidden="true">
              {name.slice(0, 1)}
            </span>
            <span className={s.brandText}>
              <b>{name}</b>
              {intro ? <small>{intro}</small> : null}
            </span>
          </div>
          {search ? (
            <form className={s.search} role="search" action="#">
              <input type="search" placeholder={search} aria-label={search} />
            </form>
          ) : null}
          <nav className={s.links} aria-label={`${name} 메뉴`}>
            {variant === 'b'
              ? menus.map((m) => (
                  <a key={m} href="#">
                    {m}
                  </a>
                ))
              : null}
            <a href="#">로그인</a>
            {variant === 'c' ? <a href="#">회원가입</a> : null}
            <a href="#" className={s.cart}>
              장바구니 <span className={s.cartN}>{cart}</span>
            </a>
          </nav>
        </div>
        {variant === 'c' ? (
          <nav className={s.cats} aria-label="상품 분류">
            {menus.map((m, i) => (
              <a key={m} href="#" aria-current={i === 0 ? 'page' : undefined}>
                {m}
              </a>
            ))}
          </nav>
        ) : null}
      </header>
      <section className={s.banner}>
        <H className={s.bannerTitle}>{banner}</H>
        <p>{bannerSub}</p>
      </section>
      <section className={s.body} aria-label="상품 목록">
        <div className={s.grid}>
          {items.map((it) => (
            <a key={it.name} href="#" className={s.item}>
              <span className={s.thumb}>
                <img src={it.img} alt="" width={240} height={240} loading="lazy" decoding="async" />
                {it.soldOut ? <span className={s.sold}>품절</span> : null}
              </span>
              <span className={s.name}>{it.name}</span>
              <b className={s.price}>{it.price.toLocaleString('ko-KR')}원</b>
            </a>
          ))}
        </div>
      </section>
      <footer className={s.foot}>{footer}</footer>
    </div>
  );
}
