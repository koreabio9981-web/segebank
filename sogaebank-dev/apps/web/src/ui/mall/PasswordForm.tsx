'use client';
/* 비밀번호 변경 폼: POST /api/me/password { current, next }. 성공하면 다른 기기의 로그인은 모두 끊김 */
import { useState, type FormEvent } from 'react';
import s from './my.module.css';

type Msg = { kind: 'ok' | 'bad'; text: string } | null;

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const current = String(fd.get('current') ?? '');
    const next = String(fd.get('next') ?? '');
    const confirm = String(fd.get('confirm') ?? '');
    if (!current || !next) return setMsg({ kind: 'bad', text: '현재 비밀번호와 새 비밀번호를 입력해 주세요' });
    if (next !== confirm) return setMsg({ kind: 'bad', text: '새 비밀번호와 확인이 서로 다릅니다' });
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/me/password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ current, next }),
      });
      const j = await res.json().catch(() => null);
      if (res.status === 401) {
        window.location.reload(); // 로그인이 끝났으면 서버가 로그인 화면으로 보냄
        return;
      }
      if (res.ok) {
        form.reset();
        setMsg({ kind: 'ok', text: '비밀번호를 바꿨습니다. 다른 기기에서는 로그아웃되었습니다.' });
      } else {
        setMsg({ kind: 'bad', text: j?.error?.message ?? '잠시 후 다시 시도해 주세요' });
      }
    } catch {
      setMsg({ kind: 'bad', text: '인터넷 연결을 확인해 주세요' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={s.form} onSubmit={submit} noValidate>
      <label className={s.field}>
        <span>현재 비밀번호</span>
        <input className={s.input} name="current" type="password" autoComplete="current-password" maxLength={128} required />
      </label>
      <label className={s.field}>
        <span>새 비밀번호</span>
        <input
          className={s.input}
          name="next"
          type="password"
          autoComplete="new-password"
          maxLength={64}
          required
          aria-describedby="pw-rule"
        />
      </label>
      <p id="pw-rule" className={s.help}>
        8~64자, 영문과 숫자를 함께 넣어 주세요. 아이디가 들어가면 안 됩니다.
      </p>
      <label className={s.field}>
        <span>새 비밀번호 확인</span>
        <input className={s.input} name="confirm" type="password" autoComplete="new-password" maxLength={64} required />
      </label>
      <p className={msg?.kind === 'ok' ? s.ok : s.bad} role={msg?.kind === 'bad' ? 'alert' : 'status'} aria-live="polite">
        {msg?.text ?? ''}
      </p>
      <button type="submit" className={s.submit} disabled={busy} aria-busy={busy || undefined}>
        {busy ? '바꾸는 중…' : '비밀번호 바꾸기'}
      </button>
    </form>
  );
}
