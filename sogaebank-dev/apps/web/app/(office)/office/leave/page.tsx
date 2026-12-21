import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Field, PageHead, SampleNote, Select, Table } from '@/ui/kit';
import { Actions, Callout, Checklist, oc } from '@/ui/office/parts';
import { ME, WALLET } from '@/mock/office';

export const metadata: Metadata = { title: '판매원 탈퇴' };

export default function LeavePage() {
  const p = (n: number) => `${n.toLocaleString('ko-KR')}P`;
  return (
    <>
      <SampleNote screen="OFF-13" />
      <PageHead title="판매원 탈퇴" desc="판매원에서 탈퇴해도 몰 회원으로는 계속 이용할 수 있습니다." />
      <Callout tone="warn">
        언제든지 탈퇴할 수 있으며 위약금은 없습니다. 탈퇴 전에 확정된 수당은 지급일에 지급되고, 정산 대기분은 월말 확정 후 지급됩니다.
      </Callout>
      <Card title="탈퇴 전 확인">
        <Table
          rows={[
            { item: '출금 가능', state: `${p(WALLET.available)} → 탈퇴 시 자동 출금 (원천징수 3.3% 후 입금)` },
            { item: '정산 대기', state: `${p(WALLET.reserved)} → 월말 확정 후 지급` },
            { item: '개인몰', state: `${ME.id}.sogaebank.com → 탈퇴 시 닫힘` },
            { item: '하위 조직', state: '그대로 유지 (내 자리는 비워 둠)' },
          ]}
          cols={[
            { key: 'item', label: '확인', render: (r) => <b>{r.item}</b> },
            { key: 'state', label: '상태' },
          ]}
        />
        <p className={oc.muted}>
          예상 수당 {p(WALLET.estimated)}는 탈퇴일 이후 구매 확정분이라 생기지 않습니다. 쇼핑 포인트(충전 {p(WALLET.shopCharge)})는 몰
          회원으로 계속 사용할 수 있습니다.
        </p>
      </Card>
      <Card title="탈퇴 신청">
        <form aria-label="판매원 탈퇴">
          <Field label="탈퇴 사유 (선택)">
            <Select options={['선택 안 함', '활동 계획 없음', '기타']} />
          </Field>
          <Checklist items={[{ label: '위 내용을 확인했습니다' }]} />
          <Actions>
            <Button type="submit" className={oc.danger}>
              판매원 탈퇴 신청
            </Button>
          </Actions>
        </form>
      </Card>
    </>
  );
}
