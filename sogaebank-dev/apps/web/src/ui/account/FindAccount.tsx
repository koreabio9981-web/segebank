'use client';
/* ACC-02 아이디 찾기 / 비밀번호 재설정 (탭). 둘 다 휴대폰 본인인증(purpose=recovery)을 먼저 함
   - 아이디 찾기: 본인인증 → POST /api/auth/find-id → 가린 아이디(ki***1) + 가입일
   - 비밀번호 재설정: 아이디 → 본인인증 → POST /api/auth/password/reset/start(토큰 15분, 화면 메모리에만 둠)
                    → 새 비밀번호 → POST /api/auth/password/reset → 모든 기기 로그아웃 → 로그인 화면 */
import Link from 'next/link';
import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { LOGIN_ID_HINT } from '@/modules/member/rules';
import { Button, ButtonLink } from '../Button';
import { call } from './api';
import { PhoneVerify } from './PhoneVerify';
import s from './account.module.css';

export type FindTab = 'id' | 'reset';
type Err = { code: string; message: string };

export function FindAccount({ initialTab = 'id' }: { initialTab?: FindTab }) {
  const [tab, setTab] = useState<FindTab>(initialTab);
  const tabs: [FindTab, string][] = [
    ['id', '아이디 찾기'],
    ['reset', '비밀번호 재설정'],
  ];
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const j = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[j]![0]);
    refs.current[j]?.focus();
  };
  return (
    <>
      <div className={s.tabs} role="tablist" aria-label="찾을 항목">
        {tabs.map(([v, label], i) => (
          <button
            key={v}
            type="button"
            role="tab"
            id={`tab-${v}`}
            aria-controls={`panel-${v}`}
            aria-selected={tab === v}
            tabIndex={tab === v ? 0 : -1}
            ref={(el) => {
              refs.current[i] = el;
            }}
            onClick={() => setTab(v)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'id' ? <FindId key="id" onReset={() => setTab('reset')} /> : <ResetPassword key="reset" />}
      </div>
      <p className={s.sub} style={{ marginTop: 12 }}>
        가입할 때 인증한 휴대폰으로 찾습니다. 이메일로 찾기는 제공하지 않습니다.
      </p>
    </>
  );
}

// ───── 아이디 찾기 ─────

type Found = { memberType: 'GENERAL' | 'CONSUMER'; loginId: string | null; joinedAt: string };

function FindId({ onReset }: { onReset: () => void }) {
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<Err | null>(null);
  const [round, setRound] = useState(0);

  const lookup = async () => {
    const r = await call<Found>('/api/auth/find-id', {});
    if (!r.ok) {
      setError(r);
      setRound((n) => n + 1);
      return;
    }
    setFound(r.data);
  };

  if (found)
    return (
      <div className={`${s.box} ${s.found}`} role="status">
        {found.loginId ? (
          <>
            <p className={s.sub}>가입한 아이디</p>
            <b>{found.loginId}</b>
            <p className={s.sub}>가입일 {found.joinedAt}</p>
            <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
              <ButtonLink href="/login" className={s.full}>
                로그인하기
              </ButtonLink>
              <Button variant="ghost" className={s.full} onClick={onReset}>
                비밀번호 재설정
              </Button>
            </div>
          </>
        ) : (
          <>
            <p>
              <strong>간편 가입 회원</strong>입니다 (가입일 {found.joinedAt}).
            </p>
            <p className={s.sub} style={{ marginTop: 6 }}>
              간편 가입은 아이디·비밀번호 없이 휴대폰 인증으로 로그인합니다.
            </p>
            <div style={{ marginTop: 14 }}>
              <ButtonLink href="/login/phone" className={s.full}>
                휴대폰 인증으로 로그인
              </ButtonLink>
            </div>
          </>
        )}
      </div>
    );

  return (
    <>
      <PhoneVerify
        key={round}
        purpose="recovery"
        onVerified={() => void lookup()}
        intro="가입할 때 인증한 휴대폰으로 본인인증하면 아이디를 알려 드립니다."
      />
      {error ? (
        <div className={s.bad} role="alert">
          {error.message}
          {error.code === 'NOT_FOUND' ? (
            <div className={s.boxLinks}>
              <Link href="/signup">회원가입</Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

// ───── 비밀번호 재설정 ─────

function ResetPassword() {
  const [loginId, setLoginId] = useState('');
  const [step, setStep] = useState<'id' | 'verify' | 'password' | 'done'>('id');
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<Err | null>(null);
  const [round, setRound] = useState(0);

  const toVerify = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginId.trim()) return setError({ code: 'INPUT', message: '아이디를 입력하세요' });
    setStep('verify');
  };

  const start = async () => {
    const r = await call<{ resetToken: string; expiresAt: string }>('/api/auth/password/reset/start', {
      loginId: loginId.trim().toLowerCase(),
    });
    if (!r.ok) {
      setError(r);
      setRound((n) => n + 1);
      return;
    }
    setError(null);
    setToken(r.data.resetToken);
    setStep('password');
  };

  if (step === 'done')
    return (
      <div className={`${s.box} ${s.found}`} role="status">
        <p>
          <strong>비밀번호를 바꿨습니다.</strong>
        </p>
        <p className={s.sub} style={{ margin: '6px 0 14px' }}>
          안전을 위해 모든 기기에서 로그아웃했습니다. 새 비밀번호로 로그인하세요.
        </p>
        <ButtonLink href="/login" className={s.full}>
          로그인하기
        </ButtonLink>
      </div>
    );

  if (step === 'password' && token)
    return (
      <NewPassword
        token={token}
        onDone={() => {
          setToken(null);
          setStep('done');
        }}
        onExpired={(e) => {
          setToken(null);
          setError(e);
          setStep('id');
        }}
      />
    );

  return (
    <>
      <form onSubmit={toVerify} noValidate>
        <div className={s.field}>
          <label htmlFor="reset-id">아이디</label>
          <div className={s.row}>
            <input
              id="reset-id"
              className={s.input}
              value={loginId}
              name="username"
              autoComplete="username"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder={LOGIN_ID_HINT}
              onChange={(e) => setLoginId(e.target.value)}
              disabled={step !== 'id'}
            />
            {step === 'id' ? (
              <Button type="submit" variant="ghost">
                다음
              </Button>
            ) : (
              <Button
                variant="ghost"
                onClick={() => {
                  setStep('id');
                  setError(null);
                }}
              >
                바꾸기
              </Button>
            )}
          </div>
        </div>
      </form>
      {step === 'verify' ? (
        <PhoneVerify
          key={round}
          purpose="recovery"
          onVerified={() => void start()}
          intro="아이디와 가입할 때 인증한 휴대폰 정보가 맞으면 새 비밀번호를 정할 수 있습니다."
        />
      ) : (
        <p className={s.sub}>아이디를 모르면 ‘아이디 찾기’ 탭에서 먼저 찾으세요.</p>
      )}
      {error ? (
        <p className={error.code === 'INPUT' ? s.msgBad : s.bad} role="alert">
          {error.message}
        </p>
      ) : null}
    </>
  );
}

function NewPassword({ token, onDone, onExpired }: { token: string; onDone: () => void; onExpired: (e: Err) => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (pw.length < 8 || pw.length > 64) return setError('비밀번호는 8~64자로 입력해 주세요');
    if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError('영문과 숫자를 함께 넣어 주세요');
    if (pw !== pw2) return setError('비밀번호가 서로 다릅니다');
    setBusy(true);
    const r = await call('/api/auth/password/reset', { token, password: pw });
    setBusy(false);
    if (r.ok) return onDone();
    if (r.code === 'RESET_TOKEN_INVALID') return onExpired(r);
    setError(r.message);
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className={s.okbox} role="status">
        ✔ 본인 확인이 끝났습니다. 15분 안에 새 비밀번호를 정하세요.
      </p>
      <div className={s.field}>
        <label htmlFor="new-pw">새 비밀번호</label>
        <div className={s.pwWrap}>
          <input
            id="new-pw"
            className={s.input}
            type={show ? 'text' : 'password'}
            value={pw}
            autoComplete="new-password"
            onChange={(e) => setPw(e.target.value)}
            aria-describedby="new-pw-hint"
          />
          <button type="button" className={s.eye} onClick={() => setShow(!show)} aria-pressed={show}>
            {show ? '숨기기' : '보기'}
          </button>
        </div>
        <p id="new-pw-hint" className={s.msg} style={{ marginTop: 4 }}>
          영문과 숫자를 함께 8~64자, 아이디가 들어가면 안 됩니다.
        </p>
      </div>
      <label className={s.field}>
        <span>새 비밀번호 확인</span>
        <input
          className={s.input}
          type={show ? 'text' : 'password'}
          value={pw2}
          autoComplete="new-password"
          onChange={(e) => setPw2(e.target.value)}
        />
      </label>
      {error ? (
        <p className={s.bad} role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" className={s.full} disabled={busy}>
        {busy ? '처리 중…' : '비밀번호 바꾸기'}
      </Button>
    </form>
  );
}
