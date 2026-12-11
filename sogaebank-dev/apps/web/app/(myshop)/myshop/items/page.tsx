import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { num, won, SampleNote } from '@/ui/kit';
import { SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { ITEMS } from '@/mock/myshop';

export const metadata: Metadata = { title: '진열 상품' };

type Props = { searchParams: Promise<{ mode?: string }> };

export default async function ItemsPage({ searchParams }: Props) {
  const pick = (await searchParams).mode === 'pick';
  const featured = ITEMS.filter((p) => p.featured).length;
  return (
    <ShopPage
      title="진열 상품"
      foot={
        <ButtonLink href="/myshop/manage" className={ss.full}>
          완료
        </ButtonLink>
      }
    >
      <SampleNote screen="SHOP-09" />
      <nav className={ss.modes} aria-label="진열 방식">
        <Link href="/myshop/items" aria-current={!pick ? 'page' : undefined}>
          전체 자동
        </Link>
        <Link href="/myshop/items?mode=pick" aria-current={pick ? 'page' : undefined}>
          직접 고르기
        </Link>
      </nav>
      <p className={ss.note}>
        {pick
          ? '스위치를 끄면 내 쇼핑몰에서 숨겨져요. 숨긴 상품은 추천할 수 없어요.'
          : '모든 상품이 보여요. ★로 추천 상품만 정할 수 있어요.'}{' '}
        추천 {featured}/10개.
      </p>
      <SBox>
        <ul className={ss.items}>
          {ITEMS.map((p) => (
            <li key={p.id}>
              {p.img ? (
                <img src={p.img} alt="" width={52} height={52} />
              ) : (
                <span className={ss.noImg} aria-hidden="true">
                  <Icon name="package" size={22} />
                </span>
              )}
              <div className={ss.itemText}>
                <b>{p.name}</b>
                <span>
                  {won(p.price)} · {p.market ? 'PV 없음(중개)' : `PV ${num(p.pv)}`}
                </span>
                {p.soldOut ? <em className={ss.soldOut}>품절</em> : null}
              </div>
              <div className={ss.ctrl}>
                <label className={ss.star} title="추천">
                  <input type="checkbox" defaultChecked={p.featured} aria-label={`${p.name} 추천`} />
                  <span aria-hidden="true">★</span>
                </label>
                {pick ? (
                  <label className={ss.switch}>
                    <input type="checkbox" defaultChecked={p.visible} aria-label={`${p.name} 보이기`} />
                    <i aria-hidden="true" />
                  </label>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </SBox>
      <p className={ss.note}>가격·설명·사진은 바꿀 수 없어요(본사 정보 그대로). 손님 화면에는 PV가 보이지 않습니다.</p>
    </ShopPage>
  );
}
