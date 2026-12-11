import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { Badge, SampleNote } from '@/ui/kit';
import { Box, Done, MPage, Note, Rows, ms } from '@/ui/membership/parts';
import { REFUND, REFUND_STEPS } from '@/mock/membership';

export const metadata: Metadata = { title: '환불 신청 완료' };

export default function RefundedPage() {
  const r = REFUND;
  const now = 0; // REQUESTED
  return (
    <MPage
      title="환불 신청 완료"
      foot={
        <>
          <ButtonLink href="/membership/wallet" className={ms.full}>
            내 포인트로 돌아가기
          </ButtonLink>
          <ButtonLink href="/membership/wallet" variant="ghost" className={ms.full}>
            신청 취소
          </ButtonLink>
        </>
      }
    >
      <SampleNote screen="ACC-17" />
      <Done icon="check" title="환불 신청을 받았어요">
        {r.requestedAt} · {r.requestNo}
      </Done>
      <Box>
        <Rows
          rows={[
            { k: '신청 금액', v: `${r.amount.toLocaleString('ko-KR')}원` },
            { k: '상태', v: <Badge tone={REFUND_STEPS[now].tone}>{REFUND_STEPS[now].label}</Badge> },
            { k: '입금 예정', v: `${r.expectedPayDate} (영업일 3일 안)` },
            { k: '받을 계좌', v: r.bankShort },
          ]}
        />
        <ol className={ms.track} aria-label="처리 단계">
          {REFUND_STEPS.map((st, i) => (
            <li key={st.key} className={i <= now ? ms.on : undefined} aria-current={i === now ? 'step' : undefined}>
              {st.label}
            </li>
          ))}
        </ol>
      </Box>
      <Note>처리 결과는 문자로 알려 드립니다. 처리 대기 중에는 신청을 취소할 수 있고, 취소하면 충전 포인트를 다시 쓸 수 있습니다.</Note>
    </MPage>
  );
}
