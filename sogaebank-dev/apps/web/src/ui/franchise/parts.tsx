/* 분양 시안 전용 부품 (단계 표시 · 체크 목록 · 브라우저 틀 · 안내 상자 · 요금제 카드 · 주소 입력). 서버 컴포넌트 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import s from './fr.module.css';

export type StepState = 'done' | 'now' | 'bad' | 'todo';
const stepMark: Record<StepState, string> = { done: '완료', now: '현재', bad: '반려', todo: '대기' };

/** 단계 표시. href 가 있으면 링크 (단계형 화면의 이동용) */
export function Steps({ items }: { items: { label: string; state: StepState; href?: string }[] }) {
  return (
    <ol className={s.steps}>
      {items.map((it, i) => {
        const body = (
          <>
            <span className={s.stepNo} aria-hidden="true">
              {it.state === 'done' ? '✓' : i + 1}
            </span>
            <span className={s.stepText}>
              {it.label}
              <small>{stepMark[it.state]}</small>
            </span>
          </>
        );
        return (
          <li key={it.label} className={s.step} data-state={it.state} aria-current={it.state === 'now' ? 'step' : undefined}>
            {it.href ? (
              <Link href={it.href} className={s.stepLink}>
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** 완료 ✓ / 미완료 ✕ / 선택(회색) 체크 목록 */
export function Checklist({ items }: { items: { label: string; done: boolean; optional?: boolean; href?: string }[] }) {
  return (
    <ul className={s.check}>
      {items.map((it) => {
        const state = it.done ? 'done' : it.optional ? 'opt' : 'todo';
        const text = (
          <>
            <span className={s.checkMark} aria-hidden="true">
              {it.done ? '✓' : it.optional ? '–' : '✕'}
            </span>
            <span className={s.checkLabel}>{it.label}</span>
            <span className="sr-only">{it.done ? ' (완료)' : it.optional ? ' (선택)' : ' (미완료)'}</span>
          </>
        );
        return (
          <li key={it.label} data-state={state}>
            {it.href ? (
              <Link href={it.href} className={s.checkRow}>
                {text}
              </Link>
            ) : (
              <span className={s.checkRow}>{text}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** 브라우저 모양 틀 (미리보기용) */
export function BrowserFrame({ url, children }: { url: string; children: ReactNode }) {
  return (
    <div className={s.frame}>
      <div className={s.frameBar}>
        <span className={s.dots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className={s.url}>
          <span aria-hidden="true">🔒 </span>
          {url}
        </span>
      </div>
      <div className={s.frameBody}>{children}</div>
    </div>
  );
}

/** 안내 상자 (warn = 노랑, info = 기본색 연하게, bad = 빨강 글자) */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'bad'; children: ReactNode }) {
  return (
    <div className={s.notice} data-tone={tone} role={tone === 'bad' ? 'alert' : undefined}>
      {children}
    </div>
  );
}

/** 입력칸 + 회색 접미 문구 (예: .sogaebank.com) */
export function SuffixInput({ id, value, suffix, readOnly }: { id: string; value: string; suffix: string; readOnly?: boolean }) {
  return (
    <span className={s.suffix}>
      <input id={id} className={s.suffixInput} defaultValue={value} readOnly={readOnly} aria-describedby={`${id}-sfx`} />
      <span id={`${id}-sfx`} className={s.suffixText}>
        {suffix}
      </span>
    </span>
  );
}

/** 검사 결과 한 줄 */
export function CheckLine({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <small className={s.checkLine} data-ok={ok ? 'true' : 'false'}>
      {ok ? '✓ ' : '✕ '}
      {children}
    </small>
  );
}

/** 버튼 줄 (오른쪽 정렬, 휴대폰에서는 줄바꿈) */
export function BtnRow({ children, start }: { children: ReactNode; start?: boolean }) {
  return <div className={`${s.btnRow} ${start ? s.btnStart : ''}`}>{children}</div>;
}

/** 작은 회색 도움말 문단 */
export function Help({ children }: { children: ReactNode }) {
  return <p className={s.help}>{children}</p>;
}

/** 두 줄 칸 (주소: 1줄 진하게, 2줄 회색) */
export function TwoLine({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  return (
    <span className={s.two}>
      <span>{top}</span>
      <small>{bottom}</small>
    </span>
  );
}

/** 카드 격자 (요금제 · 목차 카드) */
export function CardGrid({ children, min = 240 }: { children: ReactNode; min?: number }) {
  return (
    <div className={s.cardGrid} style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${min}px), 1fr))` }}>
      {children}
    </div>
  );
}

/** 금액 결정 전 표시 */
export const blankWon = (n: number | null) => (n == null ? '[ ]원' : `${n.toLocaleString('ko-KR')}원`);

export { s as frCx };
