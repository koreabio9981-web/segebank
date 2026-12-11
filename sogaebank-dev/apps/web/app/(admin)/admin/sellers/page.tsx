import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, PageHead, Pager, SampleNote, Select, Table, Toolbar, cx } from '@/ui/kit';
import { ConfirmBox, SmallButton, ax } from '@/ui/admin/AdminKit';
import { SALE_MODE_LABEL, sellers } from '@/mock/admin';

export const metadata: Metadata = { title: '판매자 목록' };

const tone = { 승인: 'ok', 승인대기: 'warn', 반려: 'sub', 정지: 'bad' } as const;

export default function SellersPage() {
  const target = sellers.find((s) => s.status === '승인')!;
  return (
    <>
      <SampleNote screen="ADM-03" />
      <PageHead
        title="판매자 목록"
        desc="판매자를 상태별로 찾고, 판매 정지·해제와 판매자별 수수료·판매 방식을 관리합니다."
        actions={<Button variant="ghost">엑셀 내려받기</Button>}
      />
      <Card title={`전체 판매자 (${sellers.length})`}>
        <form role="search">
          <Toolbar>
            <Field label="검색어">
              <Input placeholder="상호·사업자번호 검색" />
            </Field>
            <Field label="상태">
              <Select options={['전체 상태', '승인', '승인대기', '반려', '정지']} />
            </Field>
            <Field label="&nbsp;">
              <Button type="submit">검색</Button>
            </Field>
          </Toolbar>
        </form>
        <Table
          cols={[
            { key: 'id', label: '번호' },
            {
              key: 'name',
              label: '상호',
              render: (r) => (
                <span className={r.status === '정지' ? ax.dim : undefined} title={r.reason}>
                  <b>{r.name}</b>
                </span>
              ),
            },
            { key: 'owner', label: '대표자' },
            { key: 'products', label: '상품 수', align: 'num' },
            { key: 'commission', label: '수수료', align: 'num', render: (r) => `${r.commission}%` },
            { key: 'mode', label: '기본 판매 방식', render: (r) => SALE_MODE_LABEL[r.mode] },
            { key: 'account', label: '정산 계좌' },
            {
              key: 'status',
              label: '상태',
              render: (r) => (
                <>
                  <Badge tone={tone[r.status]}>{r.status}</Badge>
                  {r.reason ? <div className={cx.muted}>{r.reason}</div> : null}
                </>
              ),
            },
            {
              key: 'act',
              label: '관리',
              render: (r) => (
                <div className={ax.btnRow}>
                  <SmallButton>상세</SmallButton>
                  {r.status === '승인' ? <SmallButton danger>판매 정지</SmallButton> : null}
                  {r.status === '정지' ? <SmallButton variant="primary">정지 해제</SmallButton> : null}
                </div>
              ),
            },
          ]}
          rows={sellers.map((s) => ({ ...s }))}
          empty="조건에 맞는 판매자가 없습니다"
        />
        <Pager page={1} pages={3} />
      </Card>
      <Card title={`판매 정지 예시: ${target.name}`}>
        <Field label="정지 사유" help="5~500자. 판매자에게 알림으로 보냅니다.">
          <textarea className={ax.textarea} placeholder="예: 상품 상세에 허위 효능 표현이 반복되어 정지합니다." />
        </Field>
        <ConfirmBox title={`${target.name} 판매 정지`} action="판매 정지">
          정지하면 이 판매자의 판매중 상품 {target.products}개가 모두 판매중지되고 몰에서 숨겨집니다. 배송 전 주문 2건은 정지 후에도
          배송·환불을 처리해야 하며, 이미 구매 확정된 주문의 정산은 계속 진행됩니다.
        </ConfirmBox>
      </Card>
    </>
  );
}
