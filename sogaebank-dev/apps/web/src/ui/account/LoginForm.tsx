'use client';
/* ACC-01 로그인: 아이디·비밀번호(+ 로그인 상태 유지) → POST /api/auth/login → returnUrl(?next=) 로 이동
   관리자는 이어서 2단계 인증(처음이면 /api/auth/mfa/setup 으로 등록 정보 표시 → /api/auth/mfa/verify) */
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink } from '../Button';
import { call } from './api';
import s from './account.module.css';

type LoginData = { user: { id: number; name: string; roles: string[] }; mfaRequired: boolean; mfaSetupRequired: boolean };

export function LoginForm({ returnUrl }: { returnUrl: string }) {
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [mfa, setMfa] = useState<null | { setup: { otpauthUri: string; secret: string } | null }>(null);

  const go = (url: string) => {
    window.location.assign(url);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginId.trim()) return setError({ code: 'INPUT', message: '아이디를 입력하세요' });
    if (!password) return setError({ code: 'INPUT', message: '비밀번호를 입력하세요' });
    setBusy(true);
    const r = await call<LoginData>('/api/auth/login', { loginId: loginId.trim().toLowerCase(), password, remember });
    if (!r.ok) {
      setBusy(false);
      return setError(r);
    }
    if (!r.data.mfaRequired) return go(returnUrl);
    if (r.data.mfaSetupRequired) {
      const m = await call<{ otpauthUri: string; secret: string }>('/api/auth/mfa/setup', {});
      setBusy(false);
      if (!m.ok) return setError(m);
      return setMfa({ setup: m.data });
    }
    setBusy(false);
    setMfa({ setup: null });
  };

  if (mfa) return <MfaStep setup={mfa.setup} onDone={() => go(returnUrl === '/' ? '/admin' : returnUrl)} />;

  return (
    <form onSubmit={submit} noValidate>
      <p className={s.logo}>
        소개뱅크<span>몰</span>
      </p>
      <p className={`${s.sub} ${s.center}`} style={{ marginBottom: 20 }}>
        아이디로 로그인하세요
      </p>
      <label className={s.field}>
        <span>아이디</span>
        <input
          className={s.input}
          value={loginId}
          onChange={(e) => setLoginId(e.target.value)}
          name="username"
          autoComplete="username"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </label>
      <div className={s.field}>
        <label htmlFor="login-pw">비밀번호</label>
        <div className={s.pwWrap}>
          <input
            id="login-pw"
            className={s.input}
            type={show ? 'text' : 'password'}
            value={password}
            name="password"
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          <button type="button" className={s.eye} onClick={() => setShow(!show)} aria-pressed={show}>
            {show ? '숨기기' : '보기'}
          </button>
        </div>
      </div>
      <label className={s.check}>
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} name="remember" />
        <span>로그인 상태 유지</span>
      </label>
      {remember ? (
        <p className={s.hint}>
          브라우저를 닫아도 로그인이 남습니다. 30분 동안 쓰지 않으면 자동으로 로그아웃되며, 관리자 계정에는 적용되지 않습니다. 여러 사람이
          쓰는 기기에서는 켜지 마세요.
        </p>
      ) : null}
      {error?.code === 'ACCOUNT_LOCKED' ? (
        <div className={s.bad} role="alert">
          비밀번호를 5회 틀려 로그인이 잠겼습니다. 휴대폰 본인인증으로 비밀번호를 다시 설정하세요.
          <div className={s.boxLinks}>
            <Link href="/find-account?tab=reset">비밀번호 재설정</Link>
          </div>
        </div>
      ) : error ? (
        <p className={error.code === 'INPUT' ? s.msgBad : s.bad} role="alert">
          {error.message}
        </p>
      ) : null}
      <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
        <Button type="submit" className={s.full} disabled={busy}>
          {busy ? '처리 중…' : '로그인'}
        </Button>
        <ButtonLink
          href={`/login/phone${returnUrl !== '/' ? `?next=${encodeURIComponent(returnUrl)}` : ''}`}
          variant="ghost"
          className={s.full}
        >
          휴대폰 인증으로 로그인
        </ButtonLink>
      </div>
      <p className={`${s.sub} ${s.center}`} style={{ marginTop: 8 }}>
        간편 가입(소비자 회원)은 아이디 없이 휴대폰 인증으로 로그인합니다.
      </p>
      <nav className={s.links} aria-label="계정 도움">
        <Link href="/find-account">아이디·비밀번호 찾기</Link>
        <span aria-hidden="true">|</span>
        <Link href="/signup">회원가입</Link>
      </nav>
    </form>
  );
}

function MfaStep({ setup, onDone }: { setup: { otpauthUri: string; secret: string } | null; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError('인증 번호 6자리를 입력하세요');
    setBusy(true);
    const r = await call('/api/auth/mfa/verify', { code });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    onDone();
  };
  return (
    <form onSubmit={submit} noValidate>
      <h2 className={s.title}>관리자 2단계 인증</h2>
      {setup ? (
        <div className={s.box}>
          <h3>처음 한 번: 인증 앱에 등록</h3>
          <p className={s.sub}>
            Google Authenticator 같은 인증 앱에서 아래 주소(또는 비밀 키)를 등록하세요. 이 화면을 벗어나면 다시 볼 수 없습니다.
          </p>
          <p className={s.sub} style={{ marginTop: 8 }}>
            비밀 키
          </p>
          <p className={s.secret}>{setup.secret}</p>
          <p className={s.sub} style={{ marginTop: 8 }}>
            등록 주소
          </p>
          <p className={s.secret}>{setup.otpauthUri}</p>
        </div>
      ) : (
        <p className={s.sub} style={{ marginBottom: 12 }}>
          인증 앱에 표시된 6자리 번호를 입력하세요.
        </p>
      )}
      <label className={s.field}>
        <span>인증 번호 6자리</span>
        <input
          className={s.input}
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
      </label>
      {error ? (
        <p className={s.bad} role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" className={s.full} disabled={busy}>
        {busy ? '처리 중…' : '확인'}
      </Button>
    </form>
  );
}
