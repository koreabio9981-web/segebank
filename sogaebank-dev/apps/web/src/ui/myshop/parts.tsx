/* 개인몰 개설·관리 화면 부품 (서버 컴포넌트, 상태 없음) */
import type { ReactNode } from 'react';
import { PageHead } from '../kit';
import s from './myshop.module.css';

export const ss = s;

/** 화면 틀: 제목 · 본문 · 아래 버튼 자리 */
export function ShopPage({
  title,
  desc,
  foot,
  wide,
  children,
}: {
  title: string;
  desc?: ReactNode;
  foot?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? `${s.page} ${s.wide}` : s.page}>
      <PageHead title={title} desc={desc} />
      {children}
      {foot ? <div className={s.foot}>{foot}</div> : null}
    </div>
  );
}

export function SBox({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={s.box}>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}

/** 개설 4단계 표시 (① 주소 ② 소개 ③ 디자인 ④ 진열) */
export function OpenSteps({ step, labels }: { step: number; labels: readonly string[] }) {
  const circled = ['①', '②', '③', '④', '⑤'];
  return (
    <ol className={s.steps} aria-label={`${labels.length}단계 중 ${step}단계`}>
      {labels.map((l, i) => (
        <li key={l} className={i < step ? s.on : undefined} aria-current={i === step - 1 ? 'step' : undefined}>
          {circled[i]} {l}
        </li>
      ))}
    </ol>
  );
}

/** QR 코드 자리 그림 (시안용 무늬, 실제 QR 은 브라우저에서 생성) */
export function QrArt({ seed, label }: { seed: string; label: string }) {
  const n = 21;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const cells: [number, number][] = [];
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (finder(x, y)) continue;
      h = (h * 1103515245 + 12345) >>> 0;
      if ((h >>> 16) & 1) cells.push([x, y]);
    }
  const eye = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x + 0.5} y={y + 0.5} width={6} height={6} fill="none" stroke="currentColor" strokeWidth={1} />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="currentColor" />
    </g>
  );
  return (
    <svg className={s.qr} viewBox={`0 0 ${n} ${n}`} role="img" aria-label={label} shapeRendering="crispEdges">
      {cells.map(([x, y]) => (
        <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
      ))}
      {eye(0, 0)}
      {eye(n - 7, 0)}
      {eye(0, n - 7)}
    </svg>
  );
}
