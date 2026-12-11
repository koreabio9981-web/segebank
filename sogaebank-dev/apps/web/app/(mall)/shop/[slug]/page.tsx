import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MOCK_SHOPS, mockCard } from '@/mock/mall';
import { ButtonLink } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Empty, SampleNote } from '@/ui/kit';
import { loginHref } from '@/ui/mall/format';
import { os } from '@/ui/mall/OrderParts';
import { ProductCardView } from '@/ui/mall/ProductCard';
import { sampleCtx } from '../../_sample/ctx';

type Props = { params: Promise<{ slug: string }> };

const find = (slug: string) => (Object.hasOwn(MOCK_SHOPS, slug) ? MOCK_SHOPS[slug] : undefined);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = find((await params).slug);
  return { title: shop?.status === 'OPEN' ? shop.title : '개인몰', robots: { index: false } };
}

function Grid({ ids, label }: { ids: number[]; label: string }) {
  return (
    <ul className={os.shopGrid} aria-label={label}>
      {ids.map((id) => (
        <li key={id}>
          <ProductCardView p={mockCard(id)} />
        </li>
      ))}
    </ul>
  );
}

// SHOP-07 개인몰 홈 (손님 화면). 시안: 예시 데이터, /shop/{주소} 로 보기 (실제는 {주소}.sogaebank.com 하위 주소, 연결 전).
// 손님 화면에는 PV 를 표시하지 않음. 구매는 회원만 → 비로그인 손님에게 간편 가입 안내. 누구나
export default async function ShopHomePage({ params }: Props) {
  const slug = (await params).slug;
  const shop = find(slug);
  if (!shop) notFound();
  const { features, viewer } = await sampleCtx();

  // 판매원 기능이 꺼진 사이트(features.mlm=false 또는 member_shop=false)에서는 개인몰이 닫힘 — 시안에서는 안내만
  const featureOff = !features.mlm;

  if (shop.status !== 'OPEN' || featureOff) {
    return (
      <div className={os.narrow}>
        <SampleNote screen="SHOP-07" />
        <Card>
          <Empty title="지금은 운영하지 않는 쇼핑몰입니다" />
          <div className={os.cta}>
            <ButtonLink href="/" variant="ghost">
              소개뱅크 몰로 가기
            </ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  const join = `/signup/simple?shop=${encodeURIComponent(shop.slug)}`;
  return (
    <div>
      <SampleNote screen="SHOP-07">
        <span>실제 주소: {shop.slug}.sogaebank.com (연결 전)</span>
      </SampleNote>
      {viewer ? null : (
        <Link href={join} className={os.joinBand} prefetch={false}>
          구매는 회원만 가능 · 휴대폰 인증으로 1분 간편 가입 →
        </Link>
      )}

      <section className={os.shopHero}>
        <small>{shop.slug}.sogaebank.com</small>
        <h1>{shop.title}</h1>
      </section>

      <Card>
        <div className={os.owner}>
          <span className={os.avatar} aria-hidden="true">
            {shop.ownerName.slice(0, 1)}
          </span>
          <div>
            <b>{shop.ownerName}</b>
            <p>{shop.intro}</p>
          </div>
        </div>
      </Card>

      {shop.featured.length ? (
        <>
          <h2 className={os.secT}>★ {shop.ownerName}님이 추천하는 상품</h2>
          <Grid ids={shop.featured} label="추천 상품" />
        </>
      ) : null}
      <h2 className={os.secT}>전체 상품</h2>
      {shop.others.length ? <Grid ids={shop.others} label="전체 상품" /> : <Empty title="준비 중인 쇼핑몰이에요. 곧 상품이 올라와요." />}

      {viewer ? null : (
        <Card title="처음이세요?">
          <p>
            구매는 회원만 할 수 있어요. 휴대폰 인증만으로 간편 가입하면 추천인 {shop.ownerName}({shop.ownerLoginId})이 자동으로
            연결돼요(변경 불가).
          </p>
          <div className={os.ctaRow}>
            <ButtonLink href={join}>간편 가입 (휴대폰 인증만)</ButtonLink>
            <ButtonLink href={loginHref(`/shop/${shop.slug}`)} variant="ghost">
              로그인
            </ButtonLink>
          </div>
        </Card>
      )}

      <div className={os.bizBox}>
        <p>
          이 쇼핑몰은 소개뱅크 판매원 <b>{shop.ownerName}</b>의 개인몰입니다. 가격·상품 설명은 본사 정보와 같습니다.
        </p>
        <p>판매·결제·배송·환불 책임: (주)소개뱅크 (예시) · 대표 홍길동 · 사업자등록번호 000-00-00000</p>
        <p>통신판매업 제0000-서울00-0000호 · 다단계판매업 등록 제000-00-00000호 · 공제조합 ○○공제조합 · 고객센터 0000-0000</p>
      </div>
    </div>
  );
}
