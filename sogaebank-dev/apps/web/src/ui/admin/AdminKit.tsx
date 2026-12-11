// 관리자 영역 전용 부품 (서버 컴포넌트, 상태 없음). 공통 부품은 @/ui/kit 를 먼저 씁니다.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '../Button';
import s from './admin.module.css';

export const ax = s;

export function Notice({
  tone = 'sub',
  title,
  children,
}: {
  tone?: 'ok' | 'warn' | 'bad' | 'sub';
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`${s.notice} ${tone !== 'sub' ? s[tone] : ''}`} role={tone === 'bad' ? 'alert' : undefined}>
      {title ? <b>{title}</b> : null}
      {children ? <p>{children}</p> : null}
    </div>
  );
}

/** 단계 표시. current 앞은 완료, current 는 진행 중 */
export function Steps({ items, current }: { items: string[]; current: number }) {
  return (
    <ol className={s.steps} aria-label="진행 단계">
      {items.map((t, i) => (
        <li key={t} className={i < current ? s.done : i === current ? s.cur : undefined} aria-current={i === current ? 'step' : undefined}>
          {t}
        </li>
      ))}
    </ol>
  );
}

/**
 * 위험한 작업(확정·이체·정지) 확인 상자. 확인 문구가 함께 보이고, "확인했습니다"를 체크해야 버튼이 눌립니다(CSS 만).
 * totp 가 있으면 작업 재인증(2단계 인증 6자리) 칸을 함께 보여 줍니다.
 */
export function ConfirmBox({
  title,
  children,
  action,
  ack = '위 내용을 확인했습니다',
  totp,
  danger = true,
}: {
  title: string;
  children: ReactNode;
  action: string;
  ack?: string;
  totp?: boolean;
  danger?: boolean;
}) {
  return (
    <div className={s.confirm}>
      <b>{title}</b>
      <p>{children}</p>
      <div className={s.confirmRow}>
        <label className={s.check}>
          <input type="checkbox" className={s.ack} /> {ack}
        </label>
        {totp ? (
          <input
            className={s.totp}
            inputMode="numeric"
            maxLength={6}
            placeholder="인증 6자리"
            aria-label="2단계 인증 6자리"
            autoComplete="one-time-code"
          />
        ) : null}
        <Button className={`${s.go} ${danger ? s.danger : ''}`}>{action}</Button>
      </div>
    </div>
  );
}

export function Switch({
  label,
  desc,
  code,
  on,
  locked,
  lockNote,
}: {
  label: string;
  desc?: ReactNode;
  code?: string;
  on: boolean;
  locked?: boolean;
  lockNote?: string;
}) {
  return (
    <div className={s.switchRow}>
      <div>
        <b>{label}</b>
        {code ? <code>{code}</code> : null}
        {desc ? <small>{desc}</small> : null}
        {lockNote ? <small className={s.lockNote}>{lockNote}</small> : null}
      </div>
      <label className={s.switch}>
        <input type="checkbox" role="switch" defaultChecked={on} disabled={locked} aria-label={`${label} ${on ? '켜짐' : '꺼짐'}`} />
      </label>
    </div>
  );
}

export function Checklist({ items }: { items: { label: ReactNode; ok: boolean }[] }) {
  return (
    <ul className={s.checklist}>
      {items.map((it, i) => (
        <li key={i} className={it.ok ? undefined : s.no}>
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/** 세로 막대그래프 (마지막 막대 강조) */
export function VBars({ data, format, label }: { data: { label: string; value: number }[]; format: (n: number) => string; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={s.vbars} style={{ ['--n' as string]: data.length }} role="img" aria-label={label}>
      {data.map((d, i) => (
        <div key={d.label} className={`${s.vbar} ${i === data.length - 1 ? s.last : ''}`} title={`${d.label} ${format(d.value)}`}>
          <small>{format(d.value)}</small>
          <div className={s.col}>
            <i style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
          </div>
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function KpiLinks({ items }: { items: { label: string; value: ReactNode; sub?: ReactNode; href: string; tone?: 'bad' | 'pri' }[] }) {
  return (
    <div className={s.kpis}>
      {items.map((k) => (
        <Link key={k.label} href={k.href} className={`${s.kpi} ${k.tone ? s[k.tone] : ''}`}>
          <span>{k.label}</span>
          <b>{k.value}</b>
          {k.sub ? <small>{k.sub}</small> : null}
        </Link>
      ))}
    </div>
  );
}

export function TodoList({ items }: { items: { label: string; count: number; href: string; note?: string; tone?: string }[] }) {
  return (
    <ul className={s.todo}>
      {items.map((t) => (
        <li key={t.label}>
          <Link href={t.href}>
            <b>{t.label}</b>
            <span className={s.cnt} style={{ color: t.tone ? `var(--${t.tone})` : undefined }}>
              {t.count}건
            </span>
            {t.note ? <small>{t.note}</small> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** 금액을 두 칸으로 나눠 보여 주기 (예: 90% 출금 가능 / 10% 정산 대기) */
export function Split({ items }: { items: { label: string; value: ReactNode; sub?: ReactNode }[] }) {
  return (
    <div className={s.split}>
      {items.map((it) => (
        <div key={it.label} className={s.splitBox}>
          <span>{it.label}</span>
          <b>{it.value}</b>
          {it.sub ? <small>{it.sub}</small> : null}
        </div>
      ))}
    </div>
  );
}

export function Meter({ pct, warnAt = 80 }: { pct: number; warnAt?: number }) {
  return (
    <span className={`${s.meter} ${pct >= warnAt ? s.warn : ''}`} role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.min(100, pct)}%` }} />
    </span>
  );
}

export function SmallButton({
  children,
  variant = 'ghost',
  danger,
}: {
  children: ReactNode;
  variant?: 'primary' | 'ghost';
  danger?: boolean;
}) {
  return (
    <Button variant={variant} className={`${s.sm} ${danger ? s.danger : ''}`}>
      {children}
    </Button>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={s.link}>
      {children}
    </Link>
  );
}
