// 시안·화면 공통 부품. 서버 컴포넌트로 쓰도록 상태 없이 만듭니다.
// 시안 화면은 src/mock/* 의 예시 데이터를 쓰고, <SampleNote/> 로 예시임을 표시합니다.
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import s from './kit.module.css';

export const cx = s;
export type Tone = 'ok' | 'warn' | 'bad' | 'pri' | 'acc' | 'sub';
const toneClass: Record<Tone, string | undefined> = { ok: s.ok, warn: s.warn, bad: s.bad, pri: s.priB, acc: s.accB, sub: '' };

export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
export const num = (n: number) => n.toLocaleString('ko-KR');

/** 예시 데이터 표시 띠 */
export function SampleNote({ screen, children }: { screen?: string; children?: ReactNode }) {
  return (
    <p className={s.sample}>
      <span>예시 데이터로 만든 시안 화면입니다{screen ? ` · ${screen}` : ''}</span>
      {children}
    </p>
  );
}

export function PageHead({ title, desc, actions }: { title: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <div className={s.head}>
      <div className={s.headText}>
        <h1>{title}</h1>
        {desc ? <p>{desc}</p> : null}
      </div>
      {actions ? <div className={s.actions}>{actions}</div> : null}
    </div>
  );
}

export type StatItem = { label: string; value: ReactNode; sub?: ReactNode; tone?: 'pri' | 'acc' | 'bad' };
const statTone = { pri: 'tPri', acc: 'tAcc', bad: 'tBad' } as const;
export function Stats({ items }: { items: StatItem[] }) {
  return (
    <div className={s.stats}>
      {items.map((it) => (
        <div key={it.label} className={`${s.stat} ${it.tone ? (s[statTone[it.tone]] ?? '') : ''}`}>
          <span>{it.label}</span>
          <b>{it.value}</b>
          {it.sub ? <small>{it.sub}</small> : null}
        </div>
      ))}
    </div>
  );
}

export function Badge({ tone = 'sub', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`${s.badge} ${toneClass[tone] ?? ''}`}>{children}</span>;
}

export type Col<R> = { key: string; label: string; align?: 'num' | 'center'; render?: (r: R) => ReactNode };
/** 휴대폰 폭에서는 줄마다 "항목: 값" 으로 쌓임 */
export function Table<R extends Record<string, unknown>>({
  cols,
  rows,
  empty = '내역이 없습니다',
}: {
  cols: Col<R>[];
  rows: R[];
  empty?: string;
}) {
  if (!rows.length) return <Empty title={empty} />;
  return (
    <div className={s.tableWrap}>
      <table className={`${s.table} ${s.stack}`}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key} className={c.align ? s[c.align] : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c.key} data-l={c.label} className={c.align ? s[c.align] : undefined}>
                  {c.render ? c.render(r) : (r[c.key] as ReactNode)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className={s.toolbar}>{children}</div>;
}

export function Field({ label, help, children }: { label: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className={s.field}>
      <span className={s.fieldLabel}>{label}</span>
      {children}
      {help ? <small>{help}</small> : null}
    </div>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={s.input} />;
}
export function Select({ options, ...rest }: { options: string[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={s.input}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
export function FormGrid({ children }: { children: ReactNode }) {
  return <div className={s.formGrid}>{children}</div>;
}

export function Tabs({ items, active }: { items: { label: string; href?: string }[]; active: string }) {
  return (
    <nav className={s.tabs} aria-label="보기 전환">
      {items.map((t) =>
        t.href ? (
          <Link
            key={t.label}
            href={t.href}
            className={t.label === active ? s.on : undefined}
            aria-current={t.label === active ? 'page' : undefined}
          >
            {t.label}
          </Link>
        ) : (
          <span key={t.label} className={t.label === active ? s.on : undefined}>
            {t.label}
          </span>
        ),
      )}
    </nav>
  );
}

export function Pager({ page = 1, pages = 5 }: { page?: number; pages?: number }) {
  return (
    <div className={s.pager} aria-label="쪽 이동">
      {Array.from({ length: pages }, (_, i) => (
        <span key={i} className={i + 1 === page ? s.on : undefined}>
          {i + 1}
        </span>
      ))}
    </div>
  );
}

/** 가로 막대그래프 (값 열은 따로라 긴 막대가 값을 밀어내지 않음) */
export function Bars({
  data,
  format = num,
  tone,
}: {
  data: { label: string; value: number }[];
  format?: (n: number) => string;
  tone?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={s.bars}>
      {data.map((d) => (
        <div key={d.label} className={s.bar}>
          <span>{d.label}</span>
          <span className={s.track}>
            <i style={{ width: `${(d.value / max) * 100}%`, background: tone }} />
          </span>
          <b>{format(d.value)}</b>
        </div>
      ))}
    </div>
  );
}

export function Empty({ title, desc }: { title: string; desc?: ReactNode }) {
  return (
    <div className={s.empty}>
      <b>{title}</b>
      {desc}
    </div>
  );
}

export function KV({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className={s.kv}>
      {items.map(([k, v]) => (
        <Fragment key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

export function Cols({ children }: { children: ReactNode }) {
  return <div className={s.cols}>{children}</div>;
}
export function Row({ children }: { children: ReactNode }) {
  return <div className={s.row}>{children}</div>;
}
