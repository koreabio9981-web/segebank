// GET /api/signup/check-id?id= — 아이디 형식·예약어·중복 확인 (ACC-06)
import { z } from 'zod';
import { ok, route } from '@/lib/api';
import { checkLoginId } from '@/modules/member/signup';

const Input = z.object({ id: z.string().trim().max(40) });

export const GET = route({ schema: Input, auth: 'public' }, async ({ input, c, tenantId }) =>
  ok(await checkLoginId(c, tenantId, input.id)),
);
