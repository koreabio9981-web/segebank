/* 오피스 영역 전용 작은 부품 (서버 컴포넌트, 상태 없음). 색은 tokens.css 변수만 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/ui/Icon';
import s from './office.module.css';

export const oc = s;

/** 안내 상자: info(기본) · ok · warn · bad */
export function Callout({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'ok' | 'warn' | 'bad';
  title?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`${s.callout} ${s[tone] ?? ''}`} role={tone === 'bad' ? 'alert' : undefined}>
      {title ? <b>{title}</b> : null}
      {children ? <div>{children}</div> : null}
    </div>
  );
}

/** 수당 화면 공통 고지 한 줄 */
export function BonusDisclaimer() {
  return (
    <p className={s.disclaimer}>
      수당은 판매 실적에 따라 달라지며 보장되지 않습니다. 하위 회원 모집만으로는 수당이 생기지 않습니다(기준서 제3조).
    </p>
  );
}

export type Tile = { href: string; icon: IconName; label: string; value: ReactNode; sub?: ReactNode; accent?: boolean };
export function Tiles({ items }: { items: Tile[] }) {
  return (
    <div className={s.tiles}>
      {items.map((t) => (
        <Link key={t.label} href={t.href} className={`${s.tile} ${t.accent ? s.tileAcc : ''}`}>
          <span className={s.tileIcon}>
            <Icon name={t.icon} size={22} />
          </span>
          <span className={s.tileText}>
            <span>{t.label}</span>
            <b>{t.value}</b>
            {t.sub ? <small>{t.sub}</small> : null}
          </span>
        </Link>
      ))}
    </div>
  );
}

/** 진행 막대 (0~100). done 이면 초록 */
export function Progress({ value, label, done }: { value: number; label: string; done?: boolean }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={s.progress}>
      <div
        className={s.progressTrack}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(v)}
      >
        <i className={done ? s.progressDone : undefined} style={{ width: `${v}%` }} />
      </div>
      <span className={s.progressVal}>{Math.round(v)}%</span>
    </div>
  );
}

/** 빠른 선택 칩 (정적) */
export function Chips({ items, active }: { items: string[]; active?: string }) {
  return (
    <div className={s.chips}>
      {items.map((c) => (
        <span key={c} className={c === active ? s.chipOn : undefined}>
          {c}
        </span>
      ))}
    </div>
  );
}

/** 단계 표시 */
export function Steps({ items, current }: { items: string[]; current: number }) {
  return (
    <ol className={s.steps}>
      {items.map((t, i) => (
        <li key={t} className={i < current ? s.stepDone : i === current ? s.stepOn : undefined}>
          <span>{i < current ? '✓' : i + 1}</span>
          {t}
        </li>
      ))}
    </ol>
  );
}

/** 체크 목록 (정적 표시) */
export function Checklist({ items }: { items: { label: ReactNode; checked?: boolean; required?: boolean }[] }) {
  return (
    <ul className={s.checklist}>
      {items.map((it, i) => (
        <li key={i}>
          <label>
            <input type="checkbox" defaultChecked={it.checked} />
            <span>
              {it.required ? <em className={s.req}>[필수]</em> : null} {it.label}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** 펼침 목록 (공지 · 문의) */
export function Accordion({ items }: { items: { key: string; title: ReactNode; meta?: ReactNode; body: ReactNode; open?: boolean }[] }) {
  return (
    <div className={s.acc}>
      {items.map((it) => (
        <details key={it.key} open={it.open}>
          <summary>
            <span className={s.accTitle}>{it.title}</span>
            {it.meta ? <span className={s.accMeta}>{it.meta}</span> : null}
          </summary>
          <div className={s.accBody}>{it.body}</div>
        </details>
      ))}
    </div>
  );
}

/** 금액 · 부호 색 */
export function Signed({ n, unit = '원' }: { n: number; unit?: string }) {
  return (
    <span className={n < 0 ? s.minus : n > 0 ? s.plus : undefined}>
      {n > 0 ? '+' : ''}
      {n.toLocaleString('ko-KR')}
      {unit}
    </span>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className={s.formActions}>{children}</div>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <p className={s.muted}>{children}</p>;
}
