import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { Badge, SampleNote } from '@/ui/kit';
import { Box, Hero, MPage, Note, Notice, P, Rows, ms } from '@/ui/membership/parts';
import { REFUND } from '@/mock/membership';

export const metadata: Metadata = { title: '환불 신청' };

export default function RefundPage() {
  const r = REFUND;
  const full = r.daysSinceCharge <= 7 && !r.used;
  return (
    <MPage
      title="환불 신청"
      back="/membership/wallet"
      foot={
        <ButtonLink href="/membership/refunded" className={ms.full}>
          환불 신청하기
        </ButtonLink>
      }
    >
      <SampleNote screen="ACC-16" />
      <Hero
        label="환불 가능 금액"
        value={`${r.amount.toLocaleString('ko-KR')}원`}
        sub={`충전일 ${r.chargedAt} · 충전 후 ${r.daysSinceCharge}일`}
      />
      <Box title="금액 내역">
        <Rows
          rows={[
            { k: '환불 유형', v: full ? <Badge tone="ok">전액 환불(청약철회)</Badge> : <Badge tone="pri">잔액 환불</Badge> },
            { k: '충전 포인트 잔액', v: P(r.amount) },
            { k: '보너스 포인트·적립금', v: '환불 제외', tone: 'sub' },
            { k: '환불 수수료', v: '없음 (약관 확인 필요)', tone: 'sub' },
          ]}
        />
        {!full ? <Note>충전 후 7일이 지나 전액 환불(청약철회) 대상이 아니며, 남은 충전 포인트를 환불합니다.</Note> : null}
      </Box>
      <Box title="받을 계좌">
        <Rows rows={[{ k: '계좌', v: r.bank }]} />
        <Note>본인 명의 계좌로만 환불합니다. 계좌를 바꾸면 본인인증을 다시 합니다.</Note>
        <ButtonLink href="/membership/refund" variant="ghost">
          계좌 변경
        </ButtonLink>
      </Box>
      <Box title="환불 사유 (선택)">
        <fieldset className={ms.fs}>
          <legend className="sr-only">환불 사유</legend>
          {r.reasons.map((x, i) => (
            <label key={x} className={ms.radio}>
              <input type="radio" name="reason" value={x} defaultChecked={i === 0} />
              {x}
            </label>
          ))}
        </fieldset>
        <textarea className={ms.textarea} maxLength={100} placeholder="기타 사유 (100자 이내)" aria-label="기타 사유" />
      </Box>
      <Notice tone="warn">
        환불하면 남은 충전 포인트가 0P가 됩니다. 영업일 3일 안에 입금됩니다(운영 기준, 확인 필요). 신청 전에 본인 확인(휴대폰 인증)을 한 번
        더 합니다.
      </Notice>
    </MPage>
  );
}
