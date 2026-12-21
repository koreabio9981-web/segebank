import type { ReactNode } from 'react';
import s from './ui.module.css';

export function Card({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className ? `${s.card} ${className}` : s.card}>
      {title ? <h2 className={s.cardTitle}>{title}</h2> : null}
      {children}
    </section>
  );
}
