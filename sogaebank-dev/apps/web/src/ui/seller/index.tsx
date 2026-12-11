// 판매자센터 전용 부품 (서버 컴포넌트). 공통 부품은 @/ui/kit 를 먼저 씁니다.
import Link from 'next/link';
import type { ReactNode, TextareaHTMLAttributes } from 'react';
import { Badge } from '@/ui/kit';
import { Icon, type IconName } from '@/ui/Icon';
import { ORDER_STATUS, PRODUCT_STATUS, SETTLE_STATUS, type OrderStatus, type ProductStatus, type SettleStatus } from '@/mock/seller';
import s from './seller.module.css';

export const sx = s;

export function Thumb({ src, alt }: { src: string | null; alt: string }) {
  if (!src)
    return (
      <span className={s.thumb} aria-label={`${alt} 사진 없음`}>
        사진 없음
      </span>
    );
  return <img className={s.thumb} src={src} alt={alt} width={48} height={48} loading="lazy" decoding="async" />;
}

export function ProductCell({ src, name, sub }: { src: string | null; name: string; sub?: ReactNode }) {
  return (
    <span className={s.prod}>
      <Thumb src={src} alt={name} />
      <span>
        <b>{name}</b>
        {sub ? <small>{sub}</small> : null}
      </span>
    </span>
  );
}

type CalloutTone = 'info' | 'warn' | 'bad' | 'ok';
const calloutIcon: Record<CalloutTone, IconName> = { info: 'bell', warn: 'bell', bad: 'bell', ok: 'check' };
export function Callout({ tone = 'info', children }: { tone?: CalloutTone; children: ReactNode }) {
  return (
    <div className={`${s.callout} ${tone === 'info' ? '' : s[tone]}`} role={tone === 'bad' ? 'alert' : undefined}>
      <Icon name={calloutIcon[tone]} size={18} />
      <div>{children}</div>
    </div>
  );
}

export type TodoItem = { label: string; value: ReactNode; href: string; icon: IconName; sub?: string; tone?: 'alert' | 'acc' };
export function TodoCards({ items }: { items: TodoItem[] }) {
  return (
    <div className={s.todo}>
      {items.map((it) => (
        <Link key={it.label} href={it.href} className={`${s.todoItem} ${it.tone ? s[it.tone] : ''}`}>
          <span className={s.todoTop}>
            {it.label}
            <Icon name={it.icon} size={18} />
          </span>
          <b>{it.value}</b>
          {it.sub ? <small>{it.sub}</small> : null}
        </Link>
      ))}
    </div>
  );
}

/** 단계 표시. current 는 1부터, 지난 단계는 연하게 */
export function Steps({ items, current }: { items: string[]; current: number }) {
  return (
    <ol className={s.steps} aria-label="진행 단계">
      {items.map((label, i) => (
        <li
          key={label}
          className={i + 1 < current ? s.done : i + 1 === current ? s.now : undefined}
          aria-current={i + 1 === current ? 'step' : undefined}
        >
          {label}
        </li>
      ))}
    </ol>
  );
}

export function DropZone({ title, help }: { title: ReactNode; help?: ReactNode }) {
  return (
    <div className={s.drop}>
      <Icon name="archive" size={28} />
      <span>{title}</span>
      {help ? <small>{help}</small> : null}
    </div>
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={s.textarea} />;
}

export function SmallBtn({ children, primary, disabled }: { children: ReactNode; primary?: boolean; disabled?: boolean }) {
  return (
    <button type="button" className={`${s.smallBtn} ${primary ? s.pri : ''}`} disabled={disabled}>
      {children}
    </button>
  );
}

export function ProductBadge({ status }: { status: ProductStatus }) {
  const v = PRODUCT_STATUS[status];
  return <Badge tone={v.tone}>{v.label}</Badge>;
}
export function OrderBadge({ status }: { status: OrderStatus }) {
  const v = ORDER_STATUS[status];
  return <Badge tone={v.tone}>{v.label}</Badge>;
}
export function SettleBadge({ status }: { status: SettleStatus }) {
  const v = SETTLE_STATUS[status];
  return <Badge tone={v.tone}>{v.label}</Badge>;
}
