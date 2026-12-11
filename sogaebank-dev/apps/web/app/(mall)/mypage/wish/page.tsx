import type { Metadata } from 'next';
import { MOCK_WISH, mockCard } from '@/mock/mall';
import { ButtonLink } from '@/ui/Button';
import { PageHead, SampleNote } from '@/ui/kit';
import { BackLink, os } from '@/ui/mall/OrderParts';
import { ProductGrid } from '@/ui/mall/ProductCard';
import { sampleCtx } from '../../_sample/ctx';

export const metadata: Metadata = { title: '찜한 상품', robots: { index: false } };

// MALL-08 마이페이지 · 찜한 상품 (시안: 예시 데이터, 최근 찜한 순). 회원만
export default async function MyWishPage() {
  await sampleCtx('/mypage/wish');
  const items = MOCK_WISH.map(mockCard);
  return (
    <div>
      <SampleNote screen="MALL-08" />
      <BackLink href="/mypage">마이페이지</BackLink>
      <PageHead title="찜한 상품" desc={`${items.length}개 · 최근 찜한 순서`} />
      <ProductGrid
        items={items}
        label="찜한 상품"
        empty={
          <>
            <p>찜한 상품이 없습니다</p>
            <ButtonLink href="/" variant="ghost">
              쇼핑하러 가기
            </ButtonLink>
          </>
        }
      />
      <p className={os.help}>판매 중지·삭제된 상품은 목록에서 빠집니다.</p>
    </div>
  );
}
