'use client';
/* ACC-18 간편 가입 (소비자 회원): 약관 2종 + 휴대폰 본인인증(purpose=consumer) → POST /api/signup/consumer */
import { useState } from 'react';
import { Button } from '../Button';
import { AccountPage, RefBox, StepBar } from './AccountShell';
import { call } from './api';
import { PhoneVerify, type VerifiedPerson } from './PhoneVerify';
import { TermsChecklist, useSignupTerms } from './TermsChecklist';
import s from './account.module.css';

export function ConsumerSignupForm({ referrer }: { referrer: { code: string; name: string } }) {
  const t = useSignupTerms();
  const [person, setPerson] = useState<VerifiedPerson | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finish = async () => {
    setTried(true);
    setError(null);
    if (!t.requiredOk) return setError('필수 약관에 동의해 주세요');
    if (!person) return setError('휴대폰 본인인증을 해 주세요');
    setBusy(true);
    const r = await call('/api/signup/consumer', { agreements: t.agreements });
    if (!r.ok) {
      setBusy(false);
      return setError(r.message);
    }
    window.location.assign('/signup/simple/done');
  };

  return (
    <AccountPage
      title="간편 가입"
      back="/signup"
      foot={
        <>
          {error ? (
            <p className={s.bad} role="alert">
              {error}
            </p>
          ) : null}
          <Button className={s.full} onClick={() => void finish()} disabled={busy || !t.rows}>
            {busy ? '처리 중…' : '가입 완료'}
          </Button>
        </>
      }
    >
      <StepBar step={person ? 2 : 1} of={2} />
      <RefBox code={referrer.code} name={referrer.name} />
      <h2 style={{ fontSize: 15, margin: '4px 0 8px' }}>① 약관 동의</h2>
      <TermsChecklist t={t} showErrors={tried} note="다단계판매 안내 확인은 판매원으로 등록할 때 받습니다." />
      <h2 style={{ fontSize: 15, margin: '4px 0 8px' }}>② 휴대폰 본인인증</h2>
      <PhoneVerify
        purpose="consumer"
        verified={person}
        onVerified={(p) => {
          setPerson(p);
          setError(null);
        }}
        intro="아이디·비밀번호는 만들지 않아요. 다음 로그인도 이 휴대폰 인증으로 합니다. 한 사람당 한 계정만 가입됩니다."
      />
      <p className={s.sub}>만 19세 미만은 가입할 수 없습니다(약관 제4조).</p>
    </AccountPage>
  );
}
