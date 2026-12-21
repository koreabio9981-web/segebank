'use client';
/* 휴대폰 인증 로그인: 본인인증(purpose=login) → POST /api/auth/login/phone */
import Link from 'next/link';
import { useState } from 'react';
import { call } from './api';
import { PhoneVerify } from './PhoneVerify';
import s from './account.module.css';

export function PhoneLoginForm({ returnUrl }: { returnUrl: string }) {
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [key, setKey] = useState(0);
  const done = async () => {
    const r = await call('/api/auth/login/phone', {});
    if (!r.ok) {
      setError(r);
      setKey(key + 1);
      return;
    }
    window.location.assign(returnUrl);
  };
  return (
    <>
      <p className={s.sub} style={{ marginBottom: 12 }}>
        가입할 때 인증한 휴대폰으로 본인인증하면 바로 로그인됩니다.
      </p>
      <PhoneVerify
        key={key}
        purpose="login"
        onVerified={() => void done()}
        intro="간편 가입(소비자 회원)은 아이디 없이 이 방법으로 로그인합니다. 일반 회원도 쓸 수 있어요."
      />
      {error ? (
        <div className={s.bad} role="alert">
          {error.code === 'NO_MEMBER' ? '가입된 회원이 없습니다.' : error.message}
          {error.code === 'NO_MEMBER' ? (
            <div className={s.boxLinks}>
              <Link href="/signup">회원가입</Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
