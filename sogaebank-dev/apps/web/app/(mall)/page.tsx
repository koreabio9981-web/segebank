import Link from 'next/link';
import { listCategories, listProducts, siteFeatures } from '@/modules/catalog';
import { withMall } from '@/modules/catalog/site';
import { categoryHref } from '@/ui/mall/format';
import { MallBanner } from '@/ui/mall/MallShell';
import { ProductGrid } from '@/ui/mall/ProductCard';
import s from '@/ui/mall/catalog.module.css';

// MALL-01 홈: 배너 · 카테고리 · 추천 상품 · 신상품 (추천 기준은 판매량 집계 전까지 신상품순)
export default async function MallHome() {
  const { cats, popular, fresh, features } = await withMall(async (c, t) => ({
    features: await siteFeatures(c, t),
    cats: await listCategories(c, t),
    popular: await listProducts(c, t, { sort: 'popular', limit: 8 }),
    fresh: await listProducts(c, t, { sort: 'new', limit: 8 }),
  }));
  return (
    <>
      <h1 className="sr-only">소개뱅크 몰</h1>
      <MallBanner title="소개로 함께 크는 쇼핑">
        {/* features.mlm=false 사이트에서는 PV 안내를 하지 않음 */}
        {features.mlm ? '회원 구매는 PV(실적 점수)로 쌓입니다. ' : ''}판매 주체(소개뱅크 판매 · 중개)는 상품마다 표시합니다.
      </MallBanner>

      {cats.length ? (
        <nav aria-label="카테고리 바로가기">
          <ul className={s.cats}>
            {cats.map((c) => (
              <li key={c.id}>
                <Link href={categoryHref(c.name)} className={s.cat}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <section aria-labelledby="home-rec">
        <div className={s.secT}>
          <h2 id="home-rec">추천 상품</h2>
          <Link href="/category" className={s.secLink}>
            전체 보기 →
          </Link>
        </div>
        <ProductGrid items={popular.items} label="추천 상품" eager={4} />
      </section>

      <section aria-labelledby="home-new">
        <div className={s.secT}>
          <h2 id="home-new">신상품</h2>
          <Link href="/category?sort=new" className={s.secLink}>
            더 보기 →
          </Link>
        </div>
        <ProductGrid items={fresh.items} label="신상품" />
      </section>
    </>
  );
}
