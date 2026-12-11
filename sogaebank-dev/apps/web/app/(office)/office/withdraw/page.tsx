import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Cols, KV, PageHead, SampleNote, Stats, num } from '@/ui/kit';
import { Callout, oc } from '@/ui/office/parts';
import { WithdrawForm } from '@/ui/office/WithdrawForm';
import { ME, WALLET } from '@/mock/office';

export const metadata: Metadata = { title: '출금 신청' };

export default function WithdrawPage() {
  const account = `${ME.bank.name} ${ME.bank.masked}`;
  return (
    <>
      <SampleNote screen="OFF-06" />
      <PageHead title="출금 신청" desc="수당 포인트(출금 가능분)를 내 계좌로 출금 신청합니다." />
      <Stats
        items={[
          { label: '출금 가능', value: `${num(WALLET.available)}P`, tone: 'pri', sub: '확정 수당의 90% + 월말 해제분' },
          {
            label: '출금 불가 · 정산 대기',
            value: `${num(WALLET.reserved)}P`,
            sub: `${WALLET.reservedReleaseDate} 월말 확정 후 출금 가능`,
          },
        ]}
      />
      <Cols>
        <Card title="신청 금액">
          <WithdrawForm available={WALLET.available} account={account} />
        </Card>
        <div>
          <Card title="받는 계좌">
            <KV
              items={[
                ['은행 · 계좌', account],
                ['예금주', ME.bank.holder],
                ['계좌 확인', `확인 완료 (${ME.bank.verifiedAt})`],
                ['주민등록번호', `등록됨 (${ME.taxIdRegisteredAt}) · 번호는 표시하지 않음`],
              ]}
            />
          </Card>
          <Callout tone="info" title="출금 규칙 (기준서 제12조)">
            1만 원 이상 · 1천 원 단위로 신청합니다. 지급할 때 원천징수 3.3%를 뺀 금액이 입금되며, 신청 즉시 출금 가능 잔액에서 신청액 전부가
            차감됩니다.
          </Callout>
          <Callout tone="warn">
            매월 말일 22:00에 남은 출금 가능 잔액이 자동으로 출금 신청됩니다. 1만 원 미만은 다음 달로 이월되며 소멸하지 않습니다.
          </Callout>
          <p className={oc.muted}>실제 신청 시에는 비밀번호 등으로 본인을 한 번 더 확인합니다(시안에서는 생략).</p>
        </div>
      </Cols>
    </>
  );
}
