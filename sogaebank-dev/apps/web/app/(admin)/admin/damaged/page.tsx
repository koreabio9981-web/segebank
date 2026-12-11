import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Badge, PageHead, SampleNote, Stats, Table, num, won } from '@/ui/kit';
import { ConfirmBox, Notice } from '@/ui/admin/AdminKit';
import { damagedBySeller, damagedReturned } from '@/mock/admin';

export const metadata: Metadata = { title: '파손 반품 보관' };

export default function DamagedPage() {
  const all = damagedBySeller.flatMap((s) => s.items);
  const qty = all.reduce((a, d) => a + d.qty, 0);
  const amount = all.reduce((a, d) => a + d.amount, 0);
  return (
    <>
      <SampleNote screen="ADM-20" />
      <PageHead title="파손 반품 보관" desc="파손되어 돌아온 반품 상품을 판매자별로 모아 두었다가 한 번에 반송합니다." />
      <Stats
        items={[
          { label: '보관 중', value: `${all.length}건 · ${qty}개`, tone: 'acc' },
          { label: '반송 대기 판매자', value: `${damagedBySeller.length}곳` },
          { label: '정산 제외 금액', value: won(amount), sub: '보관 중 합계' },
          { label: '반송 완료', value: `${damagedReturned.length}건` },
        ]}
      />
      <Notice tone="warn" title="파손 반품은 다시 팔지 않습니다">
        파손 반품 금액은 판매자 정산에서 빠지고 구매자에게 환불됩니다. 파손 비용을 누가 부담할지(택배사·판매자·회사)는 확인이 필요합니다.
      </Notice>
      {damagedBySeller.map((g) => {
        const q = g.items.reduce((a, d) => a + d.qty, 0);
        return (
          <Card key={g.seller} title={`${g.seller} · 보관 ${g.items.length}건 (${q}개)`}>
            <Table
              cols={[
                { key: 'no', label: '접수번호' },
                { key: 'order', label: '주문번호' },
                { key: 'item', label: '상품' },
                { key: 'qty', label: '수량', align: 'num', render: (r) => num(r.qty) },
                { key: 'amount', label: '금액', align: 'num', render: (r) => won(r.amount) },
                { key: 'damage', label: '파손 내용' },
                { key: 'since', label: '보관 시작' },
                { key: 'st', label: '상태', render: () => <Badge tone="warn">보관중</Badge> },
              ]}
              rows={g.items.map((d) => ({ ...d }))}
            />
            <ConfirmBox
              title={`${g.seller}에게 ${g.items.length}건 (${q}개)을 모아서 반송합니다`}
              action="모아서 판매자에게 반송"
              danger={false}
            >
              반송 송장을 등록하면 판매자에게 알림이 가고, 이 상품들은 반송 이력으로 옮겨집니다.
            </ConfirmBox>
          </Card>
        );
      })}
      <Card title="반송 이력">
        <Table
          cols={[
            { key: 'no', label: '접수번호' },
            { key: 'seller', label: '판매자' },
            { key: 'order', label: '주문번호' },
            { key: 'item', label: '상품' },
            { key: 'qty', label: '수량', align: 'num' },
            { key: 'since', label: '보관 시작' },
            { key: 'returned', label: '반송일' },
            { key: 'invoice', label: '송장' },
            { key: 'st', label: '상태', render: () => <Badge>반송완료</Badge> },
          ]}
          rows={damagedReturned.map((d) => ({ ...d }))}
        />
      </Card>
    </>
  );
}
