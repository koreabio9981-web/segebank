/* 가입·로그인 화면 틀: 위 제목 줄(‹ + 제목, 또는 로고) · 본문 · 아래 고정 버튼 자리 (서버 컴포넌트) */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '../Icon';
import s from './account.module.css';

export function AccountPage({ title, back, children, foot }: { title?: string; back?: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className={s.page}>
      <header className={s.top}>
        {back ? (
          <Link href={back} className={s.back} aria-label="뒤로">
            <Icon name="chevronRight" size={22} />
          </Link>
        ) : null}
        {title ? (
          <h1>{title}</h1>
        ) : (
          <Link href="/" className={s.home}>
            소개뱅크 <span>몰</span>
          </Link>
        )}
      </header>
      <main id="main" className={s.main} tabIndex={-1}>
        <div className={s.body}>{children}</div>
        {foot ? <div className={s.foot}>{foot}</div> : null}
      </main>
    </div>
  );
}

/** 가입 단계 표시 (4칸 / 간편 가입 2칸) */
export function StepBar({ step, of = 4, label }: { step: number; of?: number; label?: string }) {
  return (
    <>
      <div
        className={s.prog}
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={of}
        aria-valuenow={step}
        aria-label={`${of}단계 중 ${step}단계`}
      >
        {Array.from({ length: of }, (_, i) => (
          <i key={i} className={i < step ? s.on : undefined} />
        ))}
      </div>
      {label ? <p className={s.progLabel}>{label}</p> : null}
    </>
  );
}

/** 추천인 상자 (잠금 표시) */
export function RefBox({ code, name, locked = true }: { code: string; name: string; locked?: boolean }) {
  return (
    <div className={s.ref}>
      <Icon name="user" size={20} />
      <span>추천인</span>
      <b>
        {code} ({name})
      </b>
      {locked ? <span className={s.lock}>자동 입력 · 변경 불가</span> : null}
    </div>
  );
}
