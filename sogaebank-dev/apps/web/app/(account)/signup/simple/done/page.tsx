// ACC-19 간편 가입 완료
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentJoinedMember } from '@/modules/member/server';
import { AccountPage, RefBox, StepBar } from '@/ui/account/AccountShell';
import { ButtonLink } from '@/ui/Button';
import s from '@/ui/account/account.module.css';

export const metadata: Metadata = { title: '간편 가입 완료' };

export default async function SimpleDonePage() {
  const m = await currentJoinedMember();
  if (!m) redirect('/');
  return (
    <AccountPage
      title="간편 가입"
      foot={
        <ButtonLink href="/" className={s.full}>
          쇼핑 계속하기
        </ButtonLink>
      }
    >
      <StepBar step={2} of={2} />
      <p className={s.emoji} aria-hidden="true">
        🎉
      </p>
      <h2 className={`${s.title} ${s.center}`}>소비자 회원 가입이 끝났어요!</h2>
      {m.referrer ? (
        <p className={`${s.sub} ${s.center}`} style={{ marginBottom: 14 }}>
          이제 {m.referrer.name}님 쇼핑몰에서 바로 구매할 수 있어요.
        </p>
      ) : null}
      {m.referrer ? <RefBox code={m.referrer.code} name={m.referrer.name} /> : null}
      <div className={s.box}>
        <div className={s.kv}>
          <span>회원 구분</span>
          <b>소비자 회원 (판매원 아님)</b>
        </div>
        <div className={s.kv}>
          <span>로그인</span>
          <b>휴대폰 인증</b>
        </div>
        {m.referrer ? (
          <div className={s.kv}>
            <span>추천인</span>
            <b>{m.referrer.code} · 변경 불가</b>
          </div>
        ) : null}
      </div>
      <p className={s.okbox}>
        판매원이 아니므로 수당은 없습니다. 판매원 활동을 원하면 나중에 오피스 › 판매원 등록에서 무료로 등록할 수 있어요 (그때
        아이디·비밀번호와 다단계판매 안내 확인을 추가로 받습니다).
      </p>
    </AccountPage>
  );
}
