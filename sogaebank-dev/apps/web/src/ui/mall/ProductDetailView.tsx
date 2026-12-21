/* 상품 상세 (MALL-04). 서버 컴포넌트. 장바구니·구매는 S3(주문) 전까지 자리만 */
import Link from 'next/link';
import type { ProductDetail } from '@/modules/catalog';
import { Button, ButtonLink } from '../Button';
import { Card } from '../Card';
import { categoryHref, loginHref as loginTo, num, productHref, won } from './format';
import { Price, ProductThumb } from './ProductCard';
import s from './catalog.module.css';

function SellerLine({ p }: { p: ProductDetail }) {
  if (p.isMarketplace) {
    return (
      <p className={s.who}>
        <span className={`${s.badge} ${s.bWarn}`}>중개 상품</span>
        <span>판매자 {p.seller.company} · 소개뱅크는 통신판매중개자</span>
      </p>
    );
  }
  return (
    <p className={s.who}>
      <span className={`${s.badge} ${s.bOk}`}>소개뱅크 판매</span>
      <span>{p.salesMode === 'CONSIGN' ? `공급 ${p.seller.company} (위탁)` : '직매입'}</span>
    </p>
  );
}

function Gallery({ p, selected }: { p: ProductDetail; selected: number }) {
  const main = p.images[selected] ?? p.images[0];
  return (
    <div className={s.gallery}>
      <div className={s.thumb}>
        <ProductThumb src={main?.url ?? null} alt={main?.alt ?? p.name} size={800} priority />
        {p.soldOut ? <span className={s.soldTag}>품절</span> : null}
      </div>
      {p.images.length > 1 ? (
        <ul className={s.thumbs} aria-label="사진 고르기">
          {p.images.map((img, i) => (
            <li key={img.url + i}>
              <Link
                href={i ? `${productHref(p.id)}?img=${i}` : productHref(p.id)}
                scroll={false}
                replace
                aria-current={img === main ? 'true' : undefined}
                aria-label={`${i + 1}번째 사진 보기`}
              >
                <ProductThumb src={img.url} alt="" size={64} />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** PV 줄: 사이트 features.mlm=false 이면 p.pv 가 없고 줄 자체를 그리지 않음 */
function PvRow({ pv, isMarketplace }: { pv: number | undefined; isMarketplace: boolean }) {
  if (pv === undefined) return null;
  const pvText =
    pv > 0 ? (
      <>
        <span className={`${s.badge} ${s.bPv}`}>PV {num(pv)}</span> <span className={s.sub}>구매 확정 시 실적</span>
      </>
    ) : isMarketplace ? (
      '없음 (중개 상품은 실적 대상 아님)'
    ) : (
      '없음 (실적 대상 아님)'
    );
  return (
    <tr>
      <th scope="row">PV</th>
      <td>{pvText}</td>
    </tr>
  );
}

function Facts({ p }: { p: ProductDetail }) {
  const pointText = p.pointPayable ? '가능 (쇼핑·수당 포인트)' : p.isMarketplace ? '불가 (카드·계좌이체만)' : '불가';
  return (
    <table className={s.facts}>
      <tbody>
        <PvRow pv={p.pv} isMarketplace={p.isMarketplace} />
        <tr>
          <th scope="row">포인트 결제</th>
          <td>{pointText}</td>
        </tr>
        <tr>
          <th scope="row">배송비</th>
          <td>
            {won(p.shipping.baseFee)} · {p.isMarketplace ? '이 판매자' : '소개뱅크 판매'} 상품 5만 원 이상 무료
            <span className={s.sub}>
              판매자마다 따로 계산합니다 · 이 상품 1개만 사면 {p.shipping.singleItemFee ? won(p.shipping.singleItemFee) : '무료'}
            </span>
          </td>
        </tr>
        <tr>
          <th scope="row">재고</th>
          <td>{p.soldOut ? <span className={s.bad}>품절</span> : `${num(p.stock)}개`}</td>
        </tr>
        {p.options.length ? (
          <tr>
            <th scope="row">옵션</th>
            <td>
              <ul className={s.opts}>
                {p.options.map((o) => (
                  <li key={o.id}>
                    {o.name}: {o.value}
                    {o.extraPrice ? ` (+${won(o.extraPrice)})` : ''}
                    {o.soldOut ? <span className={s.bad}> · 품절</span> : null}
                  </li>
                ))}
              </ul>
            </td>
          </tr>
        ) : null}
      </tbody>
    </table>
  );
}

function SellerCard({ p }: { p: ProductDetail }) {
  const rows: [string, string][] = p.isMarketplace
    ? [
        ['상호', p.seller.company],
        ['대표자', p.seller.ceo ?? '-'],
        ['사업자등록번호', p.seller.bizNo ?? '-'],
        ['통신판매업 신고번호', p.seller.mailOrderNo ?? '-'],
        ['연락처', p.seller.phone ?? '-'],
        ['이메일', p.seller.email ?? '-'],
      ]
    : [
        ['판매자', '(주)소개뱅크 (사업자 정보는 화면 아래 표시)'],
        ['공급사', `${p.seller.company} (${p.salesMode === 'CONSIGN' ? '위탁 판매' : '직매입'})`],
        ['고객센터', '소개뱅크 고객센터 (교환·환불은 소개뱅크가 처리)'],
        ['소비자피해보상', '직접판매공제조합 공제 가입 (주문 완료 시 공제번호 안내)'],
      ];
  return (
    <Card title="판매자 정보 (전자상거래법 표시 사항)">
      {p.marketplaceNotice ? (
        <p className={s.notice} role="note">
          {p.marketplaceNotice}
        </p>
      ) : null}
      <table className={s.kv}>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function ProductDetailView({ p, selectedImage = 0 }: { p: ProductDetail; selectedImage?: number }) {
  const loginHref = loginTo(productHref(p.id));
  return (
    <>
      <article className={s.detail} aria-labelledby="product-title">
        <Gallery p={p} selected={selectedImage} />
        <div className={s.info}>
          <p className={s.crumb}>
            <Link href={categoryHref(p.category)}>{p.category}</Link>
          </p>
          <SellerLine p={p} />
          <h1 id="product-title" className={s.title}>
            {p.name}
          </h1>
          <Price price={p.price} listPrice={p.listPrice} discountRate={p.discountRate} big />
          <Facts p={p} />
          {p.soldOut ? (
            <div className={s.actions}>
              <Button variant="ghost" disabled>
                장바구니 담기
              </Button>
              <Button disabled>품절</Button>
            </div>
          ) : (
            <div className={s.actions}>
              <Button variant="ghost" disabled title="장바구니는 준비 중입니다">
                장바구니 담기
              </Button>
              <ButtonLink href={loginHref}>바로 구매</ButtonLink>
            </div>
          )}
          <p className={s.actNote}>
            {p.soldOut ? '품절된 상품입니다.' : '장바구니는 준비 중입니다.'} 구매는 회원만 할 수 있습니다(로그인 후 주문).
          </p>
        </div>
      </article>

      <Card title="상품 상세">
        {p.description ? (
          <p className={s.desc}>{p.description}</p>
        ) : (
          <p className={s.desc}>판매자가 등록한 상세 설명이 여기에 표시됩니다.</p>
        )}
        {p.noticeInfo.length ? (
          <>
            <h3 className={s.subT}>상품정보제공고시</h3>
            <table className={s.kv}>
              <tbody>
                {p.noticeInfo.map(([k, v], i) => (
                  <tr key={k + i}>
                    <th scope="row">{k}</th>
                    <td>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        ) : null}
      </Card>
      <SellerCard p={p} />
      <Card title="상품 문의">
        <ButtonLink href={loginHref} variant="ghost">
          판매자에게 문의하기
        </ButtonLink>
        <p className={s.actNote}>문의는 회원만 남길 수 있습니다.</p>
      </Card>
    </>
  );
}
