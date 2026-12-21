// POST /api/auth/phone/send — 휴대폰 본인인증 인증번호 받기 (요청 횟수 제한)
// purpose: signup(일반 가입 ②, 약관 동의 후) / consumer(간편 가입, 추천 링크 필요) / login(휴대폰 인증 로그인)
//          / recovery(아이디 찾기·비밀번호 재설정)
import { z } from 'zod';
import { err, ok, route } from '@/lib/api';
import { readCookie } from '@/lib/session';
import { createDraft, draftCookie, findDraft, requireDraft, type Draft } from '@/modules/member/draft';
import { sendCode } from '@/modules/member/identity';
import { REF_COOKIE } from '@/modules/member/referral';
import { startConsumer } from '@/modules/member/signup';

const Input = z.object({
  purpose: z.enum(['signup', 'consumer', 'login', 'recovery']),
  name: z.string().trim().min(1).max(30),
  birth: z.string().regex(/^\d{8}$/),
  phone: z.string().max(20),
  carrier: z.enum(['SKT', 'KT', 'LGU', 'MVNO']).optional(), // 실제 업체 창에서 고름. 가짜 연동은 쓰지 않음
});

export const POST = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId, req, ip }) => {
  let draft: Draft;
  let newToken: string | null = null;
  if (input.purpose === 'signup') {
    draft = await requireDraft(c, req, 'GENERAL', { consents: true });
  } else {
    const flow = input.purpose === 'consumer' ? 'CONSUMER' : input.purpose === 'recovery' ? 'RECOVERY' : 'LOGIN';
    const found = await findDraft(c, req, { lock: true });
    if (found?.flow === flow) draft = found;
    else {
      const made =
        flow === 'CONSUMER' ? await startConsumer(c, tenantId, readCookie(req, REF_COOKIE)) : await createDraft(c, tenantId, flow, null);
      draft = made.draft;
      newToken = made.token;
    }
  }
  const r = await sendCode(c, tenantId, draft, input, ip);
  const headers = newToken ? { 'Set-Cookie': draftCookie(newToken) } : undefined;
  if (!r.ok) return err(r.status, r.code, r.message, headers);
  return ok({ expiresAt: r.expiresAt, phoneMasked: r.phoneMasked, devHint: r.devHint }, 200, headers);
});
