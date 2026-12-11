import { ok, requireUser, route } from '@/lib/api';
import { setupMfa } from '@/modules/auth/service';

export const POST = route({ auth: 'user' }, async ({ c, user }) => ok(await setupMfa(c, requireUser(user))));
