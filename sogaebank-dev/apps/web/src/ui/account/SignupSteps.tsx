'use client';
/* 일반 회원가입 4단계 (ACC-04~07). 단계 진행은 서버의 가입 임시 세션이 기록하고, 각 화면은 useSignupGuard 로 확인 */
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LOGIN_ID_HINT, LOGIN_ID_RE } from '@/modules/member/rules';
import { Button } from '../Button';
import { AccountPage, RefBox, StepBar } from './AccountShell';
import { call } from './api';
import { PhoneVerify, type VerifiedPerson } from './PhoneVerify';
import { TermsChecklist, useSignupTerms } from './TermsChecklist';
import { useSignupGuard } from './useSignupGuard';
import s from './account.module.css';

const Loading = ({ title, back }: { title: string; back: string }) => (
  <AccountPage title={title} back={back}>
    <p className={s.sub}>불러오는 중…</p>
  </AccountPage>
);

function ErrorLine({ e }: { e: { message: string } | null }) {
  return e ? (
    <p className={s.bad} role="alert">
      {e.message}
    </p>
  ) : null;
}

// ───── ① 약관 동의 ─────
export function TermsStep({ expired }: { expired: boolean }) {
  const router = useRouter();
  const t = useSignupTerms();
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string } | null>(null);
  const next = async () => {
    setTried(true);
    setError(null);
    if (!t.requiredOk) return setError({ message: '필수 약관에 동의해 주세요' });
    setBusy(true);
    const r = await call<{ next: string }>('/api/signup/consents', { agreements: t.agreements });
    if (!r.ok) {
      setBusy(false);
      return setError(r);
    }
    router.push(r.data.next);
  };
  return (
    <AccountPage
      title="회원가입"
      back="/signup"
      foot={
        <>
          <ErrorLine e={error} />
          <Button className={s.full} onClick={() => void next()} disabled={busy || !t.rows}>
            {busy ? '처리 중…' : '다음'}
          </Button>
        </>
      }
    >
      <StepBar step={1} label="① 약관 동의" />
      {expired ? (
        <p className={s.warn} role="status">
          가입 시간(30분)이 지났거나 처음부터 다시 진행해야 합니다. 약관 동의부터 다시 해 주세요.
        </p>
      ) : null}
      <TermsChecklist t={t} showErrors={tried} />
      <p className={s.sub}>만 19세 미만은 가입할 수 없습니다(약관 제4조). 판매원 약관은 판매원으로 등록할 때 받습니다.</p>
    </AccountPage>
  );
}

// ───── ② 휴대폰 본인인증 ─────
export function VerifyStep() {
  const router = useRouter();
  const st = useSignupGuard('/signup/verify');
  const [person, setPerson] = useState<VerifiedPerson | null>(null);
  const [error, setError] = useState<{ message: string } | null>(null);
  useEffect(() => {
    if (st?.identity) setPerson(st.identity);
  }, [st]);
  if (!st) return <Loading title="회원가입" back="/signup/terms" />;
  return (
    <AccountPage
      title="회원가입"
      back="/signup/terms"
      foot={
        <>
          <ErrorLine e={error} />
          <Button
            className={s.full}
            onClick={() => (person ? router.push('/signup/account') : setError({ message: '본인인증을 해 주세요' }))}
          >
            다음
          </Button>
        </>
      }
    >
      <StepBar step={2} label="② 휴대폰 본인인증" />
      <PhoneVerify
        purpose="signup"
        verified={person}
        onVerified={(p) => {
          setPerson(p);
          setError(null);
        }}
      />
      {person ? (
        <button type="button" className={s.view} onClick={() => setPerson(null)}>
          다른 휴대폰으로 다시 인증
        </button>
      ) : null}
    </AccountPage>
  );
}

// ───── ③ 아이디·비밀번호 ─────
type IdCheck = { state: 'idle' | 'checking' | 'ok' | 'bad' | 'error'; message: string };

function pwRule(pw: string, id: string): string | null {
  if (pw.length < 8 || pw.length > 64) return '8~64자로 입력해 주세요';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return '영문과 숫자를 함께 넣어 주세요';
  if (id && pw.toLowerCase().includes(id)) return '비밀번호에 아이디를 넣을 수 없습니다';
  return null;
}

export function AccountStep() {
  const router = useRouter();
  const st = useSignupGuard('/signup/account');
  const [loginId, setLoginId] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [email, setEmail] = useState('');
  const [show, setShow] = useState(false);
  const [idc, setIdc] = useState<IdCheck>({ state: 'idle', message: LOGIN_ID_HINT });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string } | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (st?.loginId) setLoginId(st.loginId);
  }, [st]);
  useEffect(() => {
    if (!loginId) {
      setIdc({ state: 'idle', message: LOGIN_ID_HINT });
      return;
    }
    if (!LOGIN_ID_RE.test(loginId)) {
      setIdc({ state: 'bad', message: `${LOGIN_ID_HINT}로 입력하세요` });
      return;
    }
    const my = ++seq.current;
    setIdc({ state: 'checking', message: '확인 중…' });
    const t = setTimeout(async () => {
      const r = await call<{ available: boolean; message: string }>(`/api/signup/check-id?id=${encodeURIComponent(loginId)}`);
      if (my !== seq.current) return;
      if (!r.ok) setIdc({ state: 'error', message: '아이디 확인에 실패했습니다. 잠시 후 다시 시도해 주세요' });
      else setIdc({ state: r.data.available ? 'ok' : 'bad', message: r.data.message });
    }, 300);
    return () => clearTimeout(t);
  }, [loginId]);

  if (!st) return <Loading title="회원가입" back="/signup/verify" />;
  const pwProblem = pw ? pwRule(pw, loginId) : null;
  const emailBad = !!email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const next = async () => {
    setError(null);
    if (idc.state !== 'ok') return setError({ message: '아이디를 확인해 주세요' });
    if (!pw || pwProblem) return setError({ message: '비밀번호를 확인해 주세요' });
    if (pw !== pw2) return setError({ message: '비밀번호가 서로 다릅니다' });
    if (emailBad) return setError({ message: '이메일 형식이 맞지 않습니다 (예: name@example.com)' });
    setBusy(true);
    const r = await call<{ next: string }>('/api/signup/account', { loginId, password: pw, email });
    if (!r.ok) {
      setBusy(false);
      return setError(r);
    }
    router.push(r.data.next);
  };

  const idCls = idc.state === 'ok' ? s.msgOk : idc.state === 'bad' || idc.state === 'error' ? s.msgBad : s.msg;
  return (
    <AccountPage
      title="회원가입"
      back="/signup/verify"
      foot={
        <>
          <ErrorLine e={error} />
          <Button className={s.full} onClick={() => void next()} disabled={busy || idc.state === 'error'}>
            {busy ? '처리 중…' : '다음'}
          </Button>
        </>
      }
    >
      <StepBar step={3} label="③ 아이디·비밀번호" />
      <div className={s.box}>
        <label className={s.field}>
          <span>아이디 *</span>
          <input
            className={s.input}
            value={loginId}
            autoComplete="username"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={20}
            onChange={(e) => setLoginId(e.target.value.toLowerCase().replace(/\s/g, ''))}
            aria-describedby="id-msg"
          />
          <span id="id-msg" className={idCls} aria-live="polite">
            {idc.state === 'ok' ? `✔ ${idc.message}` : idc.message}
          </span>
        </label>
        <div className={s.field}>
          <label htmlFor="new-pw">비밀번호 *</label>
          <div className={s.pwWrap}>
            <input
              id="new-pw"
              className={s.input}
              type={show ? 'text' : 'password'}
              value={pw}
              autoComplete="new-password"
              maxLength={64}
              onChange={(e) => setPw(e.target.value)}
              aria-describedby="pw-msg"
            />
            <button type="button" className={s.eye} onClick={() => setShow(!show)} aria-pressed={show}>
              {show ? '숨기기' : '보기'}
            </button>
          </div>
          <span id="pw-msg" className={!pw ? s.msg : pwProblem ? s.msgBad : s.msgOk} aria-live="polite">
            {!pw ? '8자 이상, 영문·숫자 포함' : (pwProblem ?? '✔ 8자 이상, 영문·숫자 포함')}
          </span>
        </div>
        <label className={s.field}>
          <span>비밀번호 확인 *</span>
          <input
            className={s.input}
            type={show ? 'text' : 'password'}
            value={pw2}
            autoComplete="new-password"
            maxLength={64}
            onChange={(e) => setPw2(e.target.value)}
          />
          {pw2 ? <span className={pw === pw2 ? s.msgOk : s.msgBad}>{pw === pw2 ? '✔ 일치합니다' : '비밀번호가 서로 다릅니다'}</span> : null}
        </label>
        <label className={s.field} style={{ marginBottom: 0 }}>
          <span>이메일 (선택)</span>
          <input
            className={s.input}
            type="email"
            inputMode="email"
            value={email}
            autoComplete="email"
            maxLength={100}
            onChange={(e) => setEmail(e.target.value.trim())}
          />
          <span className={emailBad ? s.msgBad : s.msg}>
            {emailBad ? '이메일 형식이 맞지 않습니다 (예: name@example.com)' : '주문 안내를 받을 이메일'}
          </span>
        </label>
      </div>
    </AccountPage>
  );
}

// ───── ④ 추천인 확인 → 가입 완료 ─────
export function ReferrerStep() {
  const router = useRouter();
  const st = useSignupGuard('/signup/referrer');
  const [code, setCode] = useState('');
  const [found, setFound] = useState<{ code: string; name: string } | null>(null);
  const [refMsg, setRefMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string } | null>(null);

  if (!st) return <Loading title="회원가입" back="/signup/account" />;
  const locked = st.referrer?.locked ? st.referrer : null;

  const check = async () => {
    setRefMsg(null);
    setFound(null);
    const v = code.trim().toLowerCase();
    if (!v) return;
    const r = await call<{ code: string; name: string }>(`/api/referrals/${encodeURIComponent(v)}`);
    if (!r.ok) return setRefMsg(r.code === 'REFERRER_NOT_FOUND' ? '추천인 아이디를 찾을 수 없습니다' : r.message);
    setFound(r.data);
  };

  const finish = async () => {
    setError(null);
    if (!locked && code.trim() && !found) return setError({ message: '추천인 아이디를 [확인]해 주세요. 추천인이 없으면 칸을 비워 두세요' });
    setBusy(true);
    const r = await call('/api/signup/complete', locked ? {} : { referrerCode: found?.code });
    if (!r.ok) {
      setBusy(false);
      if (r.code === 'ID_TAKEN') {
        setError(r);
        setTimeout(() => router.push('/signup/account'), 1500);
        return;
      }
      if (r.code === 'TERMS_CHANGED' || r.code === 'SIGNUP_EXPIRED') {
        setError(r);
        setTimeout(() => router.push('/signup/terms?expired=1'), 1500);
        return;
      }
      return setError(r);
    }
    window.location.assign('/signup/done');
  };

  return (
    <AccountPage
      title="회원가입"
      back="/signup/account"
      foot={
        <>
          <ErrorLine e={error} />
          <Button className={s.full} onClick={() => void finish()} disabled={busy}>
            {busy ? '처리 중…' : '가입 완료'}
          </Button>
        </>
      }
    >
      <StepBar step={4} label="④ 추천인 확인" />
      {locked ? (
        <RefBox code={locked.code} name={locked.name} />
      ) : (
        <div className={s.box}>
          <div className={s.field} style={{ marginBottom: 6 }}>
            <label htmlFor="ref-code">추천인 아이디 (선택)</label>
            <div className={s.row}>
              <input
                id="ref-code"
                className={s.input}
                value={code}
                autoCapitalize="off"
                spellCheck={false}
                maxLength={20}
                onChange={(e) => {
                  setCode(e.target.value.toLowerCase());
                  setFound(null);
                  setRefMsg(null);
                }}
              />
              <Button variant="ghost" onClick={() => void check()}>
                확인
              </Button>
            </div>
          </div>
          {found ? <RefBox code={found.code} name={found.name} locked={false} /> : null}
          {refMsg ? (
            <p className={s.msgBad} role="alert">
              {refMsg}
            </p>
          ) : null}
          {!found && !refMsg ? <p className={s.msg}>비워 두면 추천인 없이 가입합니다.</p> : null}
        </div>
      )}
      <div className={s.box}>
        <h3>가입 유형</h3>
        <label className={s.radio}>
          <input type="radio" name="kind" defaultChecked />
          <span>일반 회원으로 가입 (쇼핑)</span>
        </label>
        <p className={s.sub}>
          판매원 등록에 비용이 들지 않습니다. 판매원 등록은 가입 후 오피스에서 할 수 있어요. 포인트 충전은 판매원 등록 조건이 아닙니다.
        </p>
      </div>
      <p className={s.sub}>
        추천인은 가입 후 바꿀 수 없습니다. 후원(바이너리) 위치 변경은 본인·기존·새 후원인 동의와 회사 승인이 필요합니다 (기준서 제4조②).
      </p>
    </AccountPage>
  );
}
