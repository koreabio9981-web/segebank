/* 아직 만들지 않은 화면의 자리표시. 제목 + 화면 ID + "S2 이후 구현" */
import type { ReactNode } from 'react';
import { Card } from './Card';
import s from './ui.module.css';

export function Placeholder({ title, screen, children }: { title: string; screen?: string; children?: ReactNode }) {
  return (
    <Card
      title={
        <>
          {title}
          {screen ? <span className={s.screenId}>{screen}</span> : null}
        </>
      }
    >
      <p className={s.note}>S2 이후 구현</p>
      <p className={s.help}>
        화면 틀만 준비된 자리입니다. 상세 설계는 <code>reference/screens</code>
        {screen ? ` 의 ${screen}` : ''} 을 따릅니다.
      </p>
      {children}
    </Card>
  );
}
