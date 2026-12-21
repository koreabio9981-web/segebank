'use client';
/* 휴대폰 본인인증 상자 (ACC-05, ACC-18, ACC-01 휴대폰 로그인, ACC-02 아이디·비밀번호 찾기)
   이름·생년월일·통신사·휴대폰 번호 → [인증번호 받기] → 인증번호 6자리 → [확인]. 결과(CI)는 서버에만 남고 화면에는 이름·생년월일만 */
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import { Button } from '../Button';
import { call } from './api';
import s from './account.module.css';

export type VerifiedPerson = { name: string; birth: string };
type Purpose = 'signup' | 'consumer' | 'login' | 'recovery';

const CARRIERS = [
  ['SKT', 'SKT'],
  ['KT', 'KT'],
  ['LGU', 'LG U+'],
  ['MVNO', '알뜰폰'],
] as const;

const fmtPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
};

export function PhoneVerify({
  purpose,
  verified,
  onVerified,
  intro,
}: {
  purpose: Purpose;
  verified?: VerifiedPerson | null;
  onVerified: (p: VerifiedPerson) => void;
  intro?: string;
}) {
  const [name, setName] = useState('');
  const [birth, setBirth] = useState('');
  const [carrier, setCarrier] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<{ expiresAt: string; phoneMasked: string; devHint?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [left, setLeft] = useState(0);
  const uid = useId();

  useEffect(() => {
    if (!sent) return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(sent.expiresAt).getTime() - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [sent]);

  if (verified)
    return (
      <p className={s.okbox} role="status">
        ✔ {verified.name} · {verified.birth} · 본인 확인이 끝났습니다.
      </p>
    );

  const send = async () => {
    setError(null);
    const digits = phone.replace(/\D/g, '');
    if (!name.trim()) return setError({ code: 'INPUT', message: '이름을 입력하세요' });
    if (!/^\d{8}$/.test(birth)) return setError({ code: 'INPUT', message: '생년월일 8자리를 입력하세요 (예: 19900101)' });
    if (!carrier) return setError({ code: 'INPUT', message: '통신사를 선택하세요' });
    if (!/^01[016789]\d{7,8}$/.test(digits)) return setError({ code: 'INPUT', message: '휴대폰 번호를 정확히 입력하세요' });
    setBusy(true);
    const r = await call<{ expiresAt: string; phoneMasked: string; devHint?: string }>('/api/auth/phone/send', {
      purpose,
      name: name.trim(),
      birth,
      phone: digits,
      carrier,
    });
    setBusy(false);
    if (!r.ok) return setError(r);
    setSent(r.data);
    setCode('');
  };

  const verify = async () => {
    setError(null);
    if (!/^\d{6}$/.test(code)) return setError({ code: 'INPUT', message: '인증번호 6자리를 입력하세요' });
    setBusy(true);
    const r = await call<VerifiedPerson>('/api/auth/phone/verify', { code });
    setBusy(false);
    if (!r.ok) {
      if (r.code !== 'IDENTITY_CODE_MISMATCH' && r.code !== 'TOO_MANY_REQUESTS') setSent(null);
      return setError(r);
    }
    onVerified({ name: r.data.name, birth: r.data.birth });
  };

  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <div className={s.box}>
      <h2>휴대폰 본인인증</h2>
      <p className={s.sub} style={{ marginBottom: 12 }}>
        {intro ?? '한 사람이 하나의 아이디만 만들 수 있도록 확인합니다.'}
      </p>
      <label className={s.field}>
        <span>이름</span>
        <input className={s.input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" disabled={!!sent} />
      </label>
      <label className={s.field}>
        <span>생년월일 8자리</span>
        <input
          className={s.input}
          value={birth}
          inputMode="numeric"
          placeholder="19900101"
          maxLength={8}
          autoComplete="bday"
          onChange={(e) => setBirth(e.target.value.replace(/\D/g, '').slice(0, 8))}
          disabled={!!sent}
        />
      </label>
      <fieldset className={s.field} style={{ border: 0, padding: 0, margin: '0 0 14px' }}>
        <legend style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>통신사</legend>
        <div className={s.carriers}>
          {CARRIERS.map(([v, label]) => (
            <label key={v} className={carrier === v ? s.on : undefined}>
              <input
                type="radio"
                name={`carrier-${purpose}`}
                value={v}
                checked={carrier === v}
                onChange={() => setCarrier(v)}
                disabled={!!sent}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className={s.field}>
        <label htmlFor={`${uid}-phone`}>휴대폰 번호</label>
        <div className={s.row}>
          <input
            id={`${uid}-phone`}
            className={s.input}
            value={phone}
            inputMode="numeric"
            placeholder="010-0000-0000"
            autoComplete="tel-national"
            onChange={(e) => setPhone(fmtPhone(e.target.value))}
            disabled={!!sent}
          />
          <Button variant="ghost" onClick={() => void send()} disabled={busy || !!sent}>
            {sent ? '발송됨' : '인증번호 받기'}
          </Button>
        </div>
      </div>
      {sent ? (
        <>
          <p className={s.msg} role="status">
            {sent.phoneMasked}로 인증번호를 보냈습니다. 남은 시간 {mm}
          </p>
          {sent.devHint ? <p className={s.info}>{sent.devHint}</p> : null}
          <div className={s.field} style={{ marginTop: 10 }}>
            <label htmlFor={`${uid}-code`}>인증번호</label>
            <div className={s.row}>
              <input
                id={`${uid}-code`}
                className={s.input}
                value={code}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <Button onClick={() => void verify()} disabled={busy}>
                확인
              </Button>
            </div>
          </div>
          <button
            type="button"
            className={s.view}
            onClick={() => {
              setSent(null);
              setError(null);
            }}
          >
            번호를 바꾸거나 인증번호 다시 받기
          </button>
        </>
      ) : null}
      {error ? <IdentityError purpose={purpose} {...error} /> : null}
      <p className={s.sub} style={{ marginTop: 10 }}>
        주민등록번호는 여기서 받지 않습니다. 수당을 받게 될 때 한 번만 등록합니다.
      </p>
    </div>
  );
}

function IdentityError({ code, message, purpose }: { code: string; message: string; purpose: Purpose }) {
  if (code === 'ALREADY_MEMBER')
    return (
      <div className={s.bad} role="alert">
        {message}
        <div className={s.boxLinks}>
          <Link href={purpose === 'consumer' ? '/login/phone' : '/login'}>로그인</Link>
          <Link href="/find-account">아이디·비밀번호 찾기</Link>
        </div>
      </div>
    );
  if (code === 'UNDERAGE')
    return (
      <p className={s.warn} role="alert">
        {message}. 만 19세가 된 뒤 다시 가입해 주세요.
      </p>
    );
  return (
    <p className={code === 'INPUT' ? s.msgBad : s.bad} role="alert">
      {message}
    </p>
  );
}
