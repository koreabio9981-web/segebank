import type { Metadata } from 'next';
import { pvOf } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, PageHead, Pager, SampleNote, Select, Table, Toolbar, cx, num, won } from '@/ui/kit';
import { SmallButton, ax } from '@/ui/admin/AdminKit';
import { SALE_MODE_LABEL, products, sellers } from '@/mock/admin';

export const metadata: Metadata = { title: '전체 상품' };

const tone = { 판매중: 'ok', 품절: 'warn', 숨김: 'sub', 판매중지: 'bad', 검수대기: 'pri' } as const;

export default function AdminProductsPage() {
  return (
    <>
      <SampleNote screen="ADM-05" />
      <PageHead
        title="전체 상품"
        desc="모든 판매자의 상품을 찾아 판매 중지·재개하고 판매 방식·포인트 결제를 확인합니다. PV는 판매가 × 7 ÷ 11(버림)로 자동 계산됩니다."
      />
      <Card title={`전체 상품 (${products.length})`}>
        <form role="search">
          <Toolbar>
            <Field label="상품명">
              <Input placeholder="상품명 검색" />
            </Field>
            <Field label="판매자">
              <Select options={['전체 판매자', ...sellers.filter((s) => s.status === '승인').map((s) => s.name)]} />
            </Field>
            <Field label="상태">
              <Select options={['전체 상태', '판매중', '품절', '숨김', '판매중지', '검수대기']} />
            </Field>
            <Field label="판매 방식">
              <Select options={['전체', '직매입', '위탁', '중개']} />
            </Field>
            <Field label="&nbsp;">
              <Button type="submit">검색</Button>
            </Field>
          </Toolbar>
        </form>
        <Table
          cols={[
            {
              key: 'sel',
              label: '선택',
              align: 'center',
              render: (r) => <input type="checkbox" aria-label={`${r.name} 선택`} style={{ width: 20, height: 20 }} />,
            },
            { key: 'id', label: '번호' },
            { key: 'name', label: '상품명', render: (r) => <b>{r.name}</b> },
            { key: 'seller', label: '판매자' },
            { key: 'category', label: '카테고리' },
            { key: 'price', label: '판매가', align: 'num', render: (r) => won(r.price) },
            {
              key: 'pv',
              label: 'PV',
              align: 'num',
              render: (r) => (r.mode === 'MARKET' ? <span className={cx.muted}>없음</span> : num(pvOf(r.price, r.mode))),
            },
            {
              key: 'mode',
              label: '판매 방식',
              render: (r) => <Badge tone={r.mode === 'MARKET' ? 'sub' : 'pri'}>{SALE_MODE_LABEL[r.mode]}</Badge>,
            },
            { key: 'pointPay', label: '포인트 결제', render: (r) => (r.pointPay ? <Badge tone="ok">가능</Badge> : <Badge>불가</Badge>) },
            { key: 'status', label: '상태', render: (r) => <Badge tone={tone[r.status]}>{r.status}</Badge> },
            {
              key: 'act',
              label: '관리',
              render: (r) =>
                r.status === '판매중지' ? (
                  <SmallButton variant="primary">판매 재개</SmallButton>
                ) : r.status === '검수대기' ? (
                  <SmallButton variant="primary">검수 승인</SmallButton>
                ) : (
                  <SmallButton danger>판매 중지</SmallButton>
                ),
            },
          ]}
          rows={products.map((p) => ({ ...p }))}
          empty="조건에 맞는 상품이 없습니다"
        />
        <div className={ax.btnRow} style={{ marginTop: 12 }}>
          <Button variant="ghost">선택 상품 판매 방식 변경</Button>
          <Button variant="ghost">선택 상품 포인트 결제 변경</Button>
        </div>
        <Pager page={1} pages={12} />
        <p className={cx.muted}>
          일괄 변경은 한 번에 100개까지입니다. 중개 상품의 PV·포인트 결제는 판매 방식 설정의 잠금이 풀려야 바꿀 수 있습니다.
        </p>
      </Card>
    </>
  );
}
