import { z } from 'zod';
import { err, ok, requireUser, route } from '@/lib/api';
import { verifyMfa } from '@/modules/auth/service';

const Input = z.object({ code: z.string().regex(/^\d{6}$/) });

export const POST = route({ schema: Input, auth: 'user' }, async ({ input, c, user, ip }) =>
  (await verifyMfa(c, requireUser(user), input.code, ip)) ? ok({ mfaOk: true }) : err(400, 'MFA_INVALID', '인증 번호가 맞지 않습니다'),
);
