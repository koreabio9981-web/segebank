import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/ui/Button';
import { Badge, SampleNote } from '@/ui/kit';
import { Box, Hero, MPage, Note, P, ms } from '@/ui/membership/parts';
import { EARNINGS_PAY_EXAMPLE, WALLET, WALLET_TX } from '@/mock/membership';

export const metadata: Metadata = { title: '내 포인트' };

export default function WalletPage() {
  const w = WALLET;
  const total = w.bonus.amount + w.reward.amount + w.charge.amount + (w.earnings.distributor ? w.earnings.amount : 0);
  const expiring = w.bonus.amount + w.reward.amount;
  return (
    <MPage
      title="내 포인트"
      back="/mypage"
      foot={
        <ButtonLink href="/membership/refund" variant="ghost" className={ms.full}>
          남은 충전 포인트 환불 신청
        </ButtonLink>
      }
    >
      <SampleNote screen="ACC-15" />
      <Hero label="쇼핑에 쓸 수 있는 포인트" value={P(total)} sub={`${w.asOf} 기준`} />
      <Box title="종류별 포인트">
        <div className={ms.wl}>
          <div className={ms.wlHead}>
            <span>① 보너스 포인트</span>
            <Badge tone="warn">환불 불가</Badge>
            <b>{P(w.bonus.amount)}</b>
          </div>
          <small>{w.bonus.note}</small>
          <small className={ms.soon}>
            {w.bonus.expires.slice(5)} 소멸 예정 {P(w.bonus.amount)}
          </small>
        </div>
        <div className={ms.wl}>
          <div className={ms.wlHead}>
            <span>① 적립금</span>
            <Badge tone="warn">환불 불가</Badge>
            <b>{P(w.reward.amount)}</b>
          </div>
          <small>{w.reward.note}</small>
          <small className={ms.soon}>
            {w.reward.expires.slice(5)} 소멸 예정 {P(w.reward.amount)}
          </small>
        </div>
        <div className={ms.wl}>
          <div className={ms.wlHead}>
            <span>② 충전 포인트</span>
            <Badge tone="ok">환불 가능</Badge>
            <b>{P(w.charge.amount)}</b>
          </div>
          <small>{w.charge.expires}까지 (충전일부터 5년)</small>
        </div>
        {w.earnings.distributor ? (
          <Link href="/office/wallet" className={`${ms.wl} ${ms.wlLink}`}>
            <div className={ms.wlHead}>
              <span>③ 수당 포인트</span>
              <Badge tone="pri">출금 가능</Badge>
              <b>{P(w.earnings.amount)}</b>
            </div>
            <small>출금 가능 잔액만 보여요. 출금 신청은 오피스 › 내 포인트 지갑에서 →</small>
          </Link>
        ) : null}
      </Box>
      <Note>
        이번 달 말일에 사라지는 포인트: <b>{P(expiring)}</b> (보너스·적립금은 지급한 달 말일 소멸)
      </Note>
      <Note>
        결제할 때 ①→②→③ 순서로 쓰입니다(결제 화면에서 바꿀 수 있음). 수당 포인트로 결제하면 원천징수 3.3%가 함께 차감됩니다(예:{' '}
        {EARNINGS_PAY_EXAMPLE.won.toLocaleString('ko-KR')}원 결제 = {P(EARNINGS_PAY_EXAMPLE.points)} 차감). 포인트는 다른 회원에게 보낼 수
        없고, 수당 포인트는 쇼핑 포인트로 바꿀 수 없습니다.
      </Note>
      <Box title="사용 내역">
        <ul className={ms.tx}>
          {WALLET_TX.map((t, i) => (
            <li key={i}>
              <time>{t.date}</time>
              <span>{t.text}</span>
              <b className={t.amount > 0 ? ms.plus : ms.minus}>
                {t.amount > 0 ? '+' : '−'}
                {P(Math.abs(t.amount))}
              </b>
              <em>{t.kind}</em>
            </li>
          ))}
        </ul>
      </Box>
    </MPage>
  );
}
