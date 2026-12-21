/* 마이페이지 (MALL-08 최소): 내 정보 · 비밀번호 변경. 서버 컴포넌트. children: 제목 아래 메뉴(하위 화면 링크) */
import type { ReactNode } from 'react';
import { Card } from '../Card';
import { LogoutButton } from './MallAuth';
import { PasswordForm } from './PasswordForm';
import s from './my.module.css';

export type MyProfile = {
  name: string;
  loginId: string | null;
  joinedAt: string;
  memberType: string;
  hasPassword: boolean;
  /** 판매원 (features.mlm=true 사이트에서만 표시) */
  distributor: boolean;
};

const MEMBER_TYPE: Record<string, string> = { GENERAL: '일반 회원', CONSUMER: '간편 소비자 회원' };

const dateKo = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso));

export function MyPageView({ me, children }: { me: MyProfile; children?: ReactNode }) {
  const type = [MEMBER_TYPE[me.memberType] ?? '회원', me.distributor ? '판매원' : null].filter(Boolean).join(' · ');
  const rows: [string, string][] = [
    ['이름', me.name],
    ['아이디', me.loginId ?? '없음 (휴대폰 인증으로 로그인)'],
    ['가입일', dateKo(me.joinedAt)],
    ['회원 유형', type],
  ];
  return (
    <div className={s.my}>
      <div className={s.head}>
        <h1>마이페이지</h1>
        <LogoutButton className={s.logout} />
      </div>
      {children}
      <Card title="내 정보">
        <dl className={s.info}>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="비밀번호 변경">
        {me.hasPassword ? <PasswordForm /> : <p className={s.help}>휴대폰 인증으로 로그인하는 회원은 비밀번호가 없습니다.</p>}
      </Card>
    </div>
  );
}
