import type { Metadata } from 'next';
import Link from 'next/link';
import { MOCK_CART } from '@/mock/mall';
import { ButtonLink } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Empty, PageHead, SampleNote, num, won } from '@/ui/kit';
import { firstParam, loginHref } from '@/ui/mall/format';
import { LineRow, SumList, os } from '@/ui/mall/OrderParts';
import { summarize } from '@/ui/mall/orderMath';
import { sampleCtx } from '../_sample/ctx';

export const metadata: Metadata = { title: '장바구니' };

type Props = { searchParams: Promise<{ empty?: string | string[] }> };

// MALL-05 장바구니 (시안: 예시 데이터). ?empty=1 이면 빈 장바구니 화면
export default async function CartPage({ searchParams }: Props) {
  const empty = firstParam((await searchParams).empty) === '1';
  const { features, viewer } = await sampleCtx();

  if (empty) {
    return (
      <div className={os.page}>
        <SampleNote screen="MALL-05">
          <Link href="/cart">담긴 상품 예시 보기</Link>
        </SampleNote>
        <PageHead title="장바구니" />
        <Card>
          <Empty title="장바구니가 비어 있습니다" desc={<p className={os.help}>마음에 드는 상품을 담아 보세요.</p>} />
          <div className={os.cta}>
            <ButtonLink href="/">쇼핑하러 가기</ButtonLink>
          </div>
        </Card>
      </div>
    );
  }

  const sum = summarize(MOCK_CART);
  return (
    <div className={os.page}>
      <SampleNote screen="MALL-05">
        <Link href="/cart?empty=1">빈 장바구니 보기</Link>
      </SampleNote>
      <PageHead title="장바구니" desc={`${sum.count}개 상품 · 판매자마다 묶어서 배송합니다`} />
      <div className={os.layout}>
        <div>
          {sum.groups.map((g) => (
            <Card key={g.seller}>
              <div className={os.groupHead}>
                <b>{g.seller}</b>
                {g.ship > 0 ? (
                  <span className={os.warnText}>{won(g.freeLeft)} 더 담으면 배송비 무료</span>
                ) : (
                  <span className={os.okText}>배송비 무료</span>
                )}
              </div>
              {g.lines.map((l) => (
                <LineRow key={l.productId} line={l}>
                  {l.priceChangedFrom ? (
                    <span className={os.warnText}>
                      가격이 {won(l.priceChangedFrom)}에서 {won(l.unit)}으로 바뀌었습니다
                    </span>
                  ) : null}
                  <div className={os.lineFoot}>
                    <span className={os.qty}>
                      <button type="button" aria-label={`${l.product.name} 수량 빼기`}>
                        −
                      </button>
                      <input type="number" min={1} defaultValue={l.qty} aria-label={`${l.product.name} 수량`} inputMode="numeric" />
                      <button type="button" aria-label={`${l.product.name} 수량 더하기`}>
                        +
                      </button>
                    </span>
                    <span className={os.lineTotal}>{won(l.total)}</span>
                  </div>
                  <div className={os.lineFoot}>
                    <span className={os.meta}>
                      {won(l.unit)} × {l.qty}
                      {features.mlm && l.pv > 0 ? ` · PV ${num(l.pv)}` : ''}
                      {l.marketplace ? ' · 포인트 결제 불가' : ''}
                    </span>
                    <button type="button" className={os.del}>
                      삭제
                    </button>
                  </div>
                </LineRow>
              ))}
              <div className={os.groupFoot}>
                <span>
                  상품 <b>{won(g.subtotal)}</b>
                </span>
                <span>
                  배송비 <b>{g.ship ? won(g.ship) : '무료'}</b>
                </span>
              </div>
            </Card>
          ))}
          <p className={os.help}>배송비: 판매자마다 3,000원, 같은 판매자 상품 합계 5만 원 이상이면 무료입니다.</p>
        </div>

        <aside className={os.aside}>
          <Card title="결제 예정 금액">
            <SumList
              rows={[
                { label: '상품 합계', value: won(sum.itemsTotal) },
                { label: '배송비', value: won(sum.shipTotal) },
                ...(features.mlm ? [{ label: '적립 예정 PV', value: num(sum.pv) }] : []),
                { label: '결제 예정', value: won(sum.total), kind: 'total' as const },
              ]}
            />
            {sum.marketplaceTotal > 0 ? (
              <p className={os.help}>중개 상품 {won(sum.marketplaceTotal)}에는 포인트를 쓸 수 없습니다.</p>
            ) : null}
            {features.mlm ? <p className={os.help}>PV는 구매 확정 후 실적에 반영됩니다.</p> : null}
            <div className={os.cta}>
              <ButtonLink href="/checkout">{won(sum.total)} 주문하기</ButtonLink>
            </div>
            {viewer ? null : (
              <p className={os.help}>
                소개뱅크는 회원만 구매할 수 있습니다. 회원이 아니라면 <Link href={loginHref('/cart')}>로그인</Link> ·{' '}
                <Link href="/signup" prefetch={false}>
                  회원가입
                </Link>
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
