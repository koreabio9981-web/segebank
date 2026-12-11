import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { MyMenu } from '@/ui/mall/MyMenu';
import { MyPageView } from '@/ui/mall/MyPageView';
import { loadMyPage, MYPAGE_LOGIN } from './data';

export const metadata: Metadata = { title: '마이페이지', robots: { index: false } };

// MALL-08 마이페이지: 하위 화면 메뉴 · 내 정보 · 비밀번호 변경. 로그아웃 상태면 로그인 화면으로
export default async function MyPage() {
  const me = await loadMyPage();
  if (!me) redirect(MYPAGE_LOGIN);
  return (
    <MyPageView me={me}>
      <MyMenu distributor={me.distributor} />
    </MyPageView>
  );
}
