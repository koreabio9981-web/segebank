import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/ui/Button';
import { won, SampleNote } from '@/ui/kit';
import { Box, Hero, MPage, Note, P, PaidNotice, Rows, ms } from '@/ui/membership/parts';
import { PAY_METHODS, PLAN } from '@/mock/membership';

export const metadata: Metadata = { title: '포인트 충전' };

export default function ChargePage() {
  return (
    <MPage
      title="포인트 충전"
      back="/membership"
      foot={
        <ButtonLink href="/membership/charged" className={ms.full}>
          {won(PLAN.price)} 결제하기
        </ButtonLink>
      }
    >
      <SampleNote screen="ACC-13" />
      <Hero
        label="충전 금액"
        value={won(PLAN.price)}
        sub={`유료회원 금액은 관리자 설정값입니다. 1인 충전 한도: ${PLAN.limitText}(설정).`}
      />
      <Box title="받는 포인트">
        <Rows
          rows={[
            { k: '충전 포인트', v: P(PLAN.chargePoints) },
            { k: `보너스 포인트 (${PLAN.bonusRatePct}%, 관리자 설정 예시)`, v: P(PLAN.bonusPoints) },
            { k: '보너스 소멸일', v: '지급한 달 말일', tone: 'sub' },
            { k: '실적(PV)', v: '0 (구매 확정 때 발생)', tone: 'sub' },
          ]}
        />
      </Box>
      <Box title="결제 수단">
        <fieldset className={ms.fs}>
          <legend className="sr-only">결제 수단</legend>
          <div className={ms.methods}>
            {PAY_METHODS.map((m, i) => (
              <label key={m.key} className={ms.method}>
                <input type="radio" name="method" value={m.key} defaultChecked={i === 0} />
                {m.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Note>간편결제·상품권·포인트로는 충전할 수 없습니다(자금 세탁 방지).</Note>
        <label className={ms.check}>
          <input type="checkbox" name="agree" />
          <span>환불 규칙과 유의사항을 확인했습니다 (필수)</span>
          <Link href="/membership">보기</Link>
        </label>
      </Box>
      <PaidNotice />
    </MPage>
  );
}
