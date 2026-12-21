/* 장바구니·주문·마이페이지 하위 시안 공통 부품. 서버 컴포넌트(상태 없음) */
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { OrderStatus } from '@/mock/mall';
import { Badge, type Tone } from '../kit';
import { Icon, type IconName } from '../Icon';
import { productHref } from './format';
import type { PricedLine } from './orderMath';
import s from './order.module.css';

export const os = s;

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={s.back}>
      ‹ {children}
    </Link>
  );
}

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  PAID: { label: '결제완료', tone: 'pri' },
  PREPARING: { label: '배송준비', tone: 'warn' },
  SHIPPING: { label: '배송중', tone: 'pri' },
  DELIVERED: { label: '배송완료', tone: 'ok' },
  CONFIRMED: { label: '구매확정', tone: 'ok' },
  CANCELLED: { label: '취소', tone: 'sub' },
  RETURN_REQ: { label: '반품요청', tone: 'warn' },
  RETURNED: { label: '반품완료', tone: 'sub' },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const st = ORDER_STATUS[status];
  return <Badge tone={st.tone}>{st.label}</Badge>;
}

/** 상품 한 줄: 사진 · 이름(상세로) · 판매자·옵션 · 아래쪽 children(수량·금액 등) */
export function LineRow({ line, children }: { line: PricedLine; children?: ReactNode }) {
  const p = line.product;
  return (
    <div className={s.line}>
      <div className={s.thumb}>
        <img src={p.image} alt="" width={64} height={64} loading="lazy" decoding="async" />
      </div>
      <div className={s.lineBody}>
        <Link href={productHref(p.id)} className={s.lineName}>
          {p.name}
        </Link>
        <span className={s.meta}>
          {line.marketplace ? <span className={s.mp}>중개</span> : null}
          <span>{p.sellerName}</span>
          {line.option ? <span>· {line.option}</span> : null}
        </span>
        {children}
      </div>
    </div>
  );
}

export function SumList({ rows }: { rows: { label: ReactNode; value: ReactNode; kind?: 'total' | 'minus' }[] }) {
  return (
    <dl className={s.sum}>
      {rows.map((r, i) => (
        <div key={i} className={r.kind ? s[r.kind] : undefined}>
          <dt>{r.label}</dt>
          <dd>{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function InfoBox({ tone, children }: { tone?: 'ok' | 'warn' | 'pri'; children: ReactNode }) {
  const t = tone === 'ok' ? s.boxOk : tone === 'warn' ? s.boxWarn : tone === 'pri' ? s.boxPri : '';
  return <div className={`${s.box} ${t}`}>{children}</div>;
}

export type MenuItem = { href: string; label: string; desc?: string; icon: IconName };
export function MenuLinks({ items, label }: { items: MenuItem[]; label: string }) {
  return (
    <ul className={s.menu} aria-label={label}>
      {items.map((m) => (
        <li key={m.href}>
          <Link href={m.href}>
            <Icon name={m.icon} size={20} />
            <span>
              {m.label}
              {m.desc ? <small>{m.desc}</small> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
