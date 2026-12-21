import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { SampleNote } from '@/ui/kit';
import { Box, Done, MPage, Note, Notice, P, Rows, ms } from '@/ui/membership/parts';
import { CHARGE_RESULT, PLAN } from '@/mock/membership';

export const metadata: Metadata = { title: '충전 완료' };

export default function ChargedPage() {
  return (
    <MPage
      title="충전 완료"
      foot={
        <>
          <ButtonLink href="/?point=1" className={ms.full}>
            포인트로 쇼핑하기
          </ButtonLink>
          <ButtonLink href="/membership/wallet" variant="ghost" className={ms.full}>
            내 포인트 보기
          </ButtonLink>
        </>
      }
    >
      <SampleNote screen="ACC-14" />
      <Done icon="check" title="충전이 완료되었어요">
        {CHARGE_RESULT.chargedAt} · {CHARGE_RESULT.method}
      </Done>
      <Box>
        <Rows
          rows={[
            { k: '충전 포인트', v: P(PLAN.chargePoints) },
            { k: '보너스 포인트', v: P(PLAN.bonusPoints) },
            { k: '충전 포인트 유효기간', v: `${CHARGE_RESULT.chargeValidUntil}까지` },
            { k: '보너스 소멸일', v: CHARGE_RESULT.bonusExpires, tone: 'bad' },
            { k: '충전 번호', v: CHARGE_RESULT.receiptNo, tone: 'sub' },
          ]}
        />
      </Box>
      <Notice tone="warn">
        보너스 포인트는 이번 달 말일({CHARGE_RESULT.bonusExpires.slice(5)})에 사라집니다. 결제할 때 가장 먼저 쓰입니다.
      </Notice>
      <Note>영수증과 충전 내역은 마이페이지 › 내 포인트에서 볼 수 있습니다. 충전만으로는 실적(PV)이나 수당이 생기지 않습니다.</Note>
    </MPage>
  );
}
