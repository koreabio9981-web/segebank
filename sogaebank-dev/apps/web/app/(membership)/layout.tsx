// 유료회원·포인트·설치 안내 영역 (ACC-09~17): 몰 틀(warm 테마)을 그대로 쓰는 시안 화면.
// 시안이라 DB 를 읽지 않고 기본 카테고리 · 예시 회원(로그인 상태) 머리말로 보여 줌
import type { ReactNode } from 'react';
import { MallShell } from '@/ui/mall/MallShell';

export default function MembershipLayout({ children }: { children: ReactNode }) {
  return (
    <MallShell mlm viewer={{ name: '김민수' }}>
      {children}
    </MallShell>
  );
}
