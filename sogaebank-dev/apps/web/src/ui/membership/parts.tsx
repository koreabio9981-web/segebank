/* 유료회원·포인트 화면 부품 (서버 컴포넌트, 상태 없음) */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../Icon';
import s from './membership.module.css';

export const ms = s;

/** 화면 틀: 위 제목 줄(‹ + 제목) · 본문 · 아래 버튼 자리 */
export function MPage({
  title,
  back,
  foot,
  wide,
  children,
}: {
  title: string;
  back?: string;
  foot?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? `${s.page} ${s.wide}` : s.page}>
      <div className={s.top}>
        {back ? (
          <Link href={back} className={s.back} aria-label="뒤로">
            <Icon name="chevronRight" size={22} />
          </Link>
        ) : null}
        <h1>{title}</h1>
      </div>
      {children}
      {foot ? <div className={s.foot}>{foot}</div> : null}
    </div>
  );
}

export function Hero({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <section className={s.hero}>
      <span>{label}</span>
      <b>{value}</b>
      {sub ? <small>{sub}</small> : null}
    </section>
  );
}

export function Box({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={s.box}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}

export type RowTone = 'bad' | 'ok' | 'pri' | 'sub';
const toneCls: Record<RowTone, string | undefined> = { bad: s.tBad, ok: s.tOk, pri: s.tPri, sub: s.tSub };

/** 항목 · 값 두 칸 목록 */
export function Rows({ rows }: { rows: { k: ReactNode; v: ReactNode; tone?: RowTone }[] }) {
  return (
    <dl className={s.rows}>
      {rows.map((r, i) => (
        <div key={i}>
          <dt>{r.k}</dt>
          <dd className={r.tone ? toneCls[r.tone] : undefined}>{r.v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Notice({ tone = 'warn', title, children }: { tone?: 'warn' | 'bad' | 'info'; title?: string; children: ReactNode }) {
  const cls = tone === 'bad' ? s.nBad : tone === 'info' ? s.nInfo : s.nWarn;
  return (
    <div className={`${s.notice} ${cls}`} role={tone === 'bad' ? 'alert' : undefined}>
      {title ? <b>{title}</b> : null}
      {children}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className={s.note}>{children}</p>;
}

/** 완료 화면 머리 (그림 + 제목 + 설명) */
export function Done({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className={s.done}>
      <span className={s.doneIcon}>
        <Icon name={icon} size={30} />
      </span>
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </div>
  );
}

/** 유료회원 필수 고지 (PAID_MEMBERSHIP 8장, BONUS_RULES 제3조②2호) */
export function PaidNotice() {
  return (
    <Notice tone="info" title="유료회원 가입은 판매원 등록·수당 조건이 아닙니다">
      포인트 충전만으로는 실적(PV)이나 수당이 생기지 않습니다. 판매원 등록은 충전과 상관없이 무료입니다.
    </Notice>
  );
}

export const P = (n: number) => `${n.toLocaleString('ko-KR')}P`;
