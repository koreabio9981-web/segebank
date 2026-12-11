'use client';
// 가입 단계 화면 보호: 서버의 가입 임시 세션 상태를 읽어, 앞 단계를 마치지 않았으면 첫 미완료 단계로 돌려보냄
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { call } from './api';

export type SignupStatus = {
  active: boolean;
  flow?: string;
  next?: string | null;
  steps?: { consents: boolean; identity: boolean; account: boolean };
  referrer?: { code: string; name: string; locked: boolean } | null;
  identity?: { name: string; birth: string } | null;
  loginId?: string | null;
};

const ORDER = ['/signup/terms', '/signup/verify', '/signup/account', '/signup/referrer'];

export function useSignupGuard(here: string) {
  const router = useRouter();
  const [st, setSt] = useState<SignupStatus | null>(null);
  useEffect(() => {
    let live = true;
    void call<SignupStatus>('/api/signup/status').then((r) => {
      if (!live) return;
      const data: SignupStatus = r.ok ? r.data : { active: false };
      if (!data.active || data.flow !== 'GENERAL') {
        router.replace('/signup/terms?expired=1');
        return;
      }
      const next = data.next ?? ORDER[0]!;
      if (ORDER.indexOf(here) > ORDER.indexOf(next)) {
        router.replace(next);
        return;
      }
      setSt(data);
    });
    return () => {
      live = false;
    };
  }, [here, router]);
  return st;
}
