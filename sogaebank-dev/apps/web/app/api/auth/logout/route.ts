import { ok, route } from '@/lib/api';
import { revokeSession, sessionCookie } from '@/lib/session';

export const POST = route({ auth: 'public' }, async ({ c, user }) => {
  if (user) await revokeSession(c, user.idHash);
  return ok({ loggedOut: true }, 200, { 'Set-Cookie': sessionCookie(null) });
});
