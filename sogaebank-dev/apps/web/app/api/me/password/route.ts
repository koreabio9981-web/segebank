import { z } from 'zod';
import { ok, requireUser, route } from '@/lib/api';
import { changePassword } from '@/modules/auth/service';

const Input = z.object({ current: z.string().min(1).max(128), next: z.string().min(1).max(128) });

export const POST = route({ schema: Input, auth: 'user' }, async ({ input, c, user, ip }) => {
  await changePassword(c, requireUser(user), input.current, input.next, ip);
  return ok({ changed: true, otherSessionsLoggedOut: true });
});
