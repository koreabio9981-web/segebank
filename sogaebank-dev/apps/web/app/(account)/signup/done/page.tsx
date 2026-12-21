// ACC-08 가입 완료 (방금 가입해 자동 로그인된 회원)
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentJoinedMember } from '@/modules/member/server';
import { AccountPage } from '@/ui/account/AccountShell';
import { ButtonLink } from '@/ui/Button';
import s from '@/ui/account/account.module.css';

export const metadata: Metadata = { title: '가입 완료' };

export default async function DonePage() {
  const m = await currentJoinedMember();
  if (!m) redirect('/');
  return (
    <AccountPage
      title="가입 완료"
      foot={
        <ButtonLink href="/" className={s.full}>
          쇼핑 시작하기
        </ButtonLink>
      }
    >
      <p className={s.emoji} aria-hidden="true">
        🎉
      </p>
      <h2 className={`${s.title} ${s.center}`}>{m.loginId ?? '회원'}님, 가입을 축하해요!</h2>
      {m.referrer ? (
        <p className={`${s.sub} ${s.center}`}>
          추천인: {m.referrer.code} ({m.referrer.name})
        </p>
      ) : null}
      <div className={s.box} style={{ marginTop: 18 }}>
        <h3>📲 앱처럼 홈 화면에 추가하기</h3>
        <p className={s.sub}>주소창 없이 바로 열리고, 주문·배송 알림을 받을 수 있어요.</p>
      </div>
      <div className={s.box}>
        <h3>판매원 등록 (선택)</h3>
        <p className={s.sub}>판매원 등록에 비용이 들지 않습니다. 가입 후 오피스에서 언제든 신청할 수 있어요.</p>
      </div>
    </AccountPage>
  );
}
