// /r/{추천코드} — 추천 링크 (ACC-03). 코드를 쿠키(7일)에 넣고 /signup 으로 보냄
// 처음 저장된 추천인을 유지합니다(이미 올바른 추천 쿠키가 있으면 바꾸지 않음). 없는 코드면 /signup?ref=invalid 안내
import { fail } from '@/lib/api';
import { withTenant } from '@/lib/db';
import { readCookie } from '@/lib/session';
import { tenantOf } from '@/lib/tenant';
import { lookupReferrer, REF_COOKIE, refCookie } from '@/modules/member/referral';

export async function GET(req: Request) {
  try {
    const code = new URL(req.url).pathname.split('/').pop() ?? '';
    const site = await tenantOf(req);
    const existing = readCookie(req, REF_COOKIE);
    const res = await withTenant(site.tenantId, async (c) => {
      if (existing) {
        const keep = await lookupReferrer(c, site.tenantId, existing);
        if (keep.ok) return { location: '/signup', cookie: null };
      }
      const r = await lookupReferrer(c, site.tenantId, code);
      if (!r.ok) return { location: `/signup?ref=${r.code === 'REFERRER_NOT_FOUND' ? 'invalid' : 'unavailable'}`, cookie: null };
      return { location: '/signup', cookie: refCookie(r.referrer.code) };
    });
    const headers: [string, string][] = [
      ['Location', res.location],
      ['Cache-Control', 'no-store'],
    ];
    if (res.cookie) headers.push(['Set-Cookie', res.cookie]);
    return new Response(null, { status: 303, headers });
  } catch (e) {
    return fail(e);
  }
}
