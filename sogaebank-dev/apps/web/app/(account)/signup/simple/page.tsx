// ACC-18 간편 가입 (소비자 회원): 약관 2종 + 휴대폰 본인인증, 추천인 = 추천 링크(개인몰 주인) 고정
import type { Metadata } from 'next';
import { referrerFromPageCookie } from '@/modules/member/server';
import { AccountPage } from '@/ui/account/AccountShell';
import { ConsumerSignupForm } from '@/ui/account/ConsumerSignupForm';
import { ButtonLink } from '@/ui/Button';
import s from '@/ui/account/account.module.css';

export const metadata: Metadata = { title: '간편 가입' };

export default async function SimpleSignupPage() {
  const { referrer, error } = await referrerFromPageCookie();
  if (!referrer)
    return (
      <AccountPage
        title="간편 가입"
        back="/signup"
        foot={
          <ButtonLink href="/signup/terms" className={s.full}>
            일반 회원가입 하기
          </ButtonLink>
        }
      >
        <p className={s.warn} role="alert">
          {error ?? '간편 가입은 추천 링크나 개인몰에서 들어왔을 때만 할 수 있어요.'} 일반 회원가입은 누구나 할 수 있습니다.
        </p>
      </AccountPage>
    );
  return <ConsumerSignupForm referrer={{ code: referrer.code, name: referrer.maskedName }} />;
}
