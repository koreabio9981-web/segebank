import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Input, PageHead, Pager, SampleNote, Select, Table, Tabs, Toolbar, num, won, type Col } from '@/ui/kit';
import { Callout, ProductBadge, ProductCell, SmallBtn, sx } from '@/ui/seller';
import { PRODUCT_STATUS, SALE_MODE_LABEL, productPv, products, type ProductStatus, type SellerProduct } from '@/mock/seller';

export const metadata: Metadata = { title: '상품 목록' };

const FILTERS: { key: string; label: string; statuses: ProductStatus[] | null }[] = [
  { key: 'all', label: '전체', statuses: null },
  { key: 'on', label: '판매중', statuses: ['ON_SALE'] },
  { key: 'soldout', label: '품절', statuses: ['SOLD_OUT'] },
  { key: 'hidden', label: '숨김', statuses: ['HIDDEN'] },
  { key: 'etc', label: '검수·판매중지', statuses: ['REVIEW', 'BLOCKED'] },
];

const cols: Col<SellerProduct>[] = [
  {
    key: 'name',
    label: '상품',
    render: (r) => <ProductCell src={r.img} name={r.name} sub={`#${r.id} · ${r.code}`} />,
  },
  { key: 'category', label: '카테고리' },
  { key: 'mode', label: '판매 방식', render: (r) => SALE_MODE_LABEL[r.mode] },
  { key: 'price', label: '판매가', align: 'num', render: (r) => won(r.price) },
  {
    key: 'stock',
    label: '재고',
    align: 'num',
    render: (r) => (r.stock === 0 ? <span className={sx.badText}>0</span> : num(r.stock)),
  },
  {
    key: 'pv',
    label: 'PV',
    align: 'num',
    render: (r) => (r.mode === 'MARKET' ? <span className={sx.muted}>없음</span> : num(productPv(r))),
  },
  {
    key: 'status',
    label: '상태',
    align: 'center',
    render: (r) => (
      <span title={r.blockReason ? `관리자가 판매를 중지한 상품입니다. 사유: ${r.blockReason}` : undefined}>
        <ProductBadge status={r.status} />
      </span>
    ),
  },
  {
    key: 'manage',
    label: '관리',
    render: (r) => (
      <span className={sx.btnRow}>
        <SmallBtn disabled={r.status === 'BLOCKED'}>재고</SmallBtn>
        <SmallBtn disabled={r.status === 'BLOCKED' || r.status === 'REVIEW'}>{r.status === 'HIDDEN' ? '보이기' : '숨기기'}</SmallBtn>
        <SmallBtn>수정</SmallBtn>
      </span>
    ),
  },
];

type Props = { searchParams: Promise<{ s?: string }> };

export default async function SellerProducts({ searchParams }: Props) {
  const { s } = await searchParams;
  const filter = FILTERS.find((f) => f.key === s) ?? FILTERS[0]!;
  const rows = filter.statuses ? products.filter((p) => filter.statuses!.includes(p.status)) : products;
  const blocked = products.filter((p) => p.status === 'BLOCKED');

  return (
    <>
      <SampleNote screen="SEL-04" />
      <PageHead
        title={`내 상품 (${products.length}개)`}
        desc="재고·노출 상태를 바로 고칩니다. PV와 판매 방식은 회사가 정하며 보기만 할 수 있습니다."
        actions={
          <>
            <ButtonLink href="/seller/add">+ 개별 등록</ButtonLink>
            <ButtonLink href="/seller/bulk" variant="ghost">
              일괄 등록
            </ButtonLink>
          </>
        }
      />
      {blocked.length ? (
        <Callout tone="bad">
          <p>
            관리자가 판매를 중지한 상품이 {blocked.length}개 있습니다. 사유: {blocked.map((b) => b.blockReason).join(', ')}
          </p>
        </Callout>
      ) : null}
      <Card>
        <Toolbar>
          <Input type="search" placeholder="상품명 검색" aria-label="상품명 검색" maxLength={60} />
          <Select aria-label="카테고리" options={['전체 카테고리', '식품', '건강', '생활', '뷰티', '가전']} defaultValue="전체 카테고리" />
          <Button>검색</Button>
        </Toolbar>
        <Tabs
          items={FILTERS.map((f) => ({
            label: `${f.label} ${f.statuses ? products.filter((p) => f.statuses!.includes(p.status)).length : products.length}`,
            href: f.key === 'all' ? '/seller/products' : `/seller/products?s=${f.key}`,
          }))}
          active={`${filter.label} ${rows.length}`}
        />
        <Table cols={cols} rows={rows} empty="조건에 맞는 상품이 없습니다" />
        <Pager page={1} pages={1} />
        <p className={sx.muted}>
          상태 배지:{' '}
          {Object.values(PRODUCT_STATUS)
            .map((v) => v.label)
            .join(' · ')}
          . 재고를 0으로 바꾸면 품절, 품절 상품에 재고를 넣으면 판매중으로 바뀝니다.
        </p>
      </Card>
    </>
  );
}
