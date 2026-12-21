/* 상품 카드 · 격자 (MALL-01 5번). 서버 컴포넌트 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ProductCard as Card } from '@/modules/catalog';
import { Icon } from '../Icon';
import { productHref, won } from './format';
import s from './catalog.module.css';

export function ProductThumb({
  src,
  alt,
  size = 400,
  priority = false,
}: {
  src: string | null;
  alt: string;
  size?: number;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div className={s.noImg} role="img" aria-label={alt ? `${alt} (사진 준비 중)` : '사진 준비 중'}>
        <Icon name="package" size={size >= 200 ? 48 : 24} />
        <span className={s.noImgText}>사진 준비 중</span>
      </div>
    );
  }
  // 정적 사진(public/), 크기 고정으로 레이아웃 밀림 없음
  return <img className={s.img} src={src} alt={alt} width={size} height={size} loading={priority ? 'eager' : 'lazy'} decoding="async" />;
}

export function Price({
  price,
  listPrice,
  discountRate,
  big = false,
}: {
  price: number;
  listPrice: number | null;
  discountRate: number;
  big?: boolean;
}) {
  return (
    <p className={big ? `${s.pr} ${s.prBig}` : s.pr}>
      {discountRate > 0 && listPrice ? (
        <>
          <s className={s.list}>
            <span className="sr-only">정가 </span>
            {won(listPrice)}
          </s>{' '}
          {big ? (
            <em className={s.rate}>
              <span className="sr-only">할인율 </span>
              {discountRate}%
            </em>
          ) : null}
          {big ? <br /> : null}
        </>
      ) : null}
      <b className={s.now}>
        <span className="sr-only">판매가 </span>
        {won(price)}
      </b>
      {!big && discountRate > 0 ? <em className={s.rate}>{discountRate}%</em> : null}
    </p>
  );
}

export function ProductCardView({ p, priority = false }: { p: Card; priority?: boolean }) {
  return (
    <Link href={productHref(p.id)} className={s.pc}>
      <div className={s.thumb}>
        <ProductThumb src={p.image} alt={p.name} priority={priority} />
        {p.soldOut ? <span className={s.soldTag}>품절</span> : null}
      </div>
      <p className={s.nm}>{p.name}</p>
      <Price price={p.price} listPrice={p.listPrice} discountRate={p.discountRate} />
      <p className={s.sl}>
        {p.isMarketplace ? <span className={s.mpTag}>중개</span> : null}
        <span>{p.sellerName}</span>
        {p.soldOut ? <span className={s.bad}> · 품절</span> : null}
      </p>
    </Link>
  );
}

export function ProductGrid({ items, label, empty, eager = 0 }: { items: Card[]; label: string; empty?: ReactNode; eager?: number }) {
  if (!items.length) return <div className={s.empty}>{empty ?? '상품이 없습니다'}</div>;
  return (
    <ul className={s.plist} aria-label={label}>
      {items.map((p, i) => (
        <li key={p.id}>
          <ProductCardView p={p} priority={i < eager} />
        </li>
      ))}
    </ul>
  );
}
