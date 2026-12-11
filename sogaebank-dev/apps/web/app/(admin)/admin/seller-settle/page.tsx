import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, PageHead, SampleNote, Select, Stats, Table, Toolbar, cx, won } from '@/ui/kit';
import { ConfirmBox, Steps, ax } from '@/ui/admin/AdminKit';
import { settlePeriods, settlements } from '@/mock/admin';

export const metadata: Metadata = { title: '판매자 정산' };

/** 수수료 = 판매액 × 수수료율 (원 미만 버림). 정수 연산 */
const fee = (gross: number, rate: number) => Math.floor((gross * rate) / 100);

export default function SellerSettlePage() {
  const rows = settlements.map((s) => {
    const commission = fee(s.gross, s.rate);
    return { ...s, commission, net: s.gross - commission + s.adjust };
  });
  const t = rows.reduce((a, r) => ({ gross: a.gross + r.gross, commission: a.commission + r.commission, net: a.net + r.net }), {
    gross: 0,
    commission: 0,
    net: 0,
  });
  return (
    <>
      <SampleNote screen="ADM-04" />
      <PageHead
        title="판매자 정산"
        desc="월 2회: 1~15일분 → 20일 지급, 16~말일분 → 다음 달 5일 지급. 구매 확정된 위탁·중개 주문 기준입니다."
      />
      <Stats
        items={[
          { label: '판매액 합계', value: won(t.gross) },
          { label: '수수료 합계', value: won(t.commission), tone: 'acc' },
          { label: '지급액 합계', value: won(t.net), tone: 'pri' },
          { label: '지급 예정일', value: '12/20', sub: '12월 1차분 · 12/16부터 확정 가능' },
        ]}
      />
      <Card title="정산">
        <Steps items={['정산 계산', '검토 · 조정', '정산 확정 → 지급 요청', '지급 완료']} current={1} />
        <Toolbar>
          <Field label="정산 기간">
            <Select options={settlePeriods} />
          </Field>
          <Field label="&nbsp;">
            <Button variant="ghost">정산 계산</Button>
          </Field>
          <Field label="&nbsp;">
            <Button variant="ghost">엑셀 내려받기</Button>
          </Field>
        </Toolbar>
        <Table
          cols={[
            {
              key: 'seller',
              label: '판매자',
              render: (r) => (
                <>
                  {r.seller} {r.suspended ? <Badge tone="bad">정지</Badge> : null}
                </>
              ),
            },
            { key: 'gross', label: '판매액', align: 'num', render: (r) => won(r.gross) },
            { key: 'commission', label: '수수료', align: 'num', render: (r) => `${won(r.commission)} (${r.rate}%)` },
            {
              key: 'adjust',
              label: '조정',
              align: 'num',
              render: (r) => (r.adjust ? <span className={r.adjust < 0 ? ax.neg : undefined}>{won(r.adjust)}</span> : '-'),
            },
            { key: 'net', label: '지급액', align: 'num', render: (r) => <b>{won(r.net)}</b> },
            { key: 'status', label: '상태', render: (r) => <Badge tone="warn">{r.status}</Badge> },
          ]}
          rows={rows}
        />
        <p className={cx.muted}>
          합계: 판매액 {won(t.gross)} · 수수료 {won(t.commission)} · 지급액 {won(t.net)}. 수수료는 원 미만 버림, 조정액은 반품 차감·보상 등
          사유가 있는 금액입니다.
        </p>
        <ConfirmBox title={`${rows.length}개 판매자, 지급액 합계 ${won(t.net)}을 확정할까요?`} action="정산 확정" totp>
          기간이 끝난 12/16부터 확정할 수 있습니다(지금은 미리 보기). 확정 후에는 다시 계산할 수 없고 지급 배치가 만들어집니다. 확정 뒤 생긴
          반품은 다음 정산 기간에 마이너스 조정으로 반영합니다.
        </ConfirmBox>
      </Card>
    </>
  );
}
