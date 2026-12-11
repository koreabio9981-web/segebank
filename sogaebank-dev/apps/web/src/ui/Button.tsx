import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import s from './ui.module.css';

type Variant = 'primary' | 'ghost' | 'accent';

function cls(variant: Variant, extra?: string) {
  return [s.btn, variant === 'ghost' ? s.ghost : variant === 'accent' ? s.accent : '', extra].filter(Boolean).join(' ');
}

export function Button({
  variant = 'primary',
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={cls(variant, className)} {...rest} />;
}

export function ButtonLink({
  href,
  variant = 'primary',
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cls(variant, className)}>
      {children}
    </Link>
  );
}
