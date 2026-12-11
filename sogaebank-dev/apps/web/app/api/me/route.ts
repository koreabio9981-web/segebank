import { ok, requireUser, route } from '@/lib/api';

export const GET = route({ auth: 'user' }, async ({ user }) => {
  const u = requireUser(user);
  return ok({ id: u.userId, name: u.name, roles: u.roles, memberType: u.memberType, locale: u.locale, mfaOk: u.mfaOk });
});
