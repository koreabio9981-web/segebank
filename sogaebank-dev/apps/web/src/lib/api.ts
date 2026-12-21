// API 공통 (DEV_DESIGN 8-2): 응답 형식 · 입력 검사 · 사이트 · 로그인 · 권한 · 트랜잭션
import { NextResponse } from 'next/server';
import type { PoolClient } from 'pg';
import { ZodError, type ZodType } from 'zod';

import { ApiError } from './errors';
import { withTenant } from './db';
import { tenantOf } from './tenant';
import { isAdmin, loadSession, readCookie, type SessionUser } from './session';

export { ApiError };

export const ok = <T>(data: T, status = 200, headers?: HeadersInit) => NextResponse.json({ data }, { status, headers });
export const err = (status: number, code: string, message: string, headers?: HeadersInit) =>
  NextResponse.json({ error: { code, message } }, { status, headers });

export function fail(e: unknown) {
  if (e instanceof ApiError) return err(e.status, e.code, e.message);
  if (e instanceof ZodError) return err(400, 'INVALID_INPUT', '입력값을 확인해 주세요');
  if (e instanceof SyntaxError) return err(400, 'INVALID_JSON', '요청 형식이 올바르지 않습니다');
  console.error(e);
  return err(500, 'INTERNAL', '잠시 후 다시 시도해 주세요');
}

export function clientIp(req: Request): string | null {
  if (process.env.TRUST_PROXY !== '1') return null;
  const f = req.headers.get('x-forwarded-for');
  const ip = f?.split(',')[0]?.trim();
  return ip && /^[0-9a-fA-F:.]+$/.test(ip) ? ip : null;
}

/** 공개 API용: 입력 검사만 (DB·로그인 없음) */
export function handler<I>(schema: ZodType<I> | null, run: (input: I, req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await run(await parseInput(schema, req), req);
    } catch (e) {
      return fail(e);
    }
  };
}

async function parseInput<I>(schema: ZodType<I> | null, req: Request): Promise<I> {
  if (!schema) return undefined as I;
  const raw = req.method === 'GET' || req.method === 'DELETE' ? Object.fromEntries(new URL(req.url).searchParams) : await req.json();
  return schema.parse(raw);
}

// ---- 사이트 + 로그인 + 권한 + 트랜잭션을 한 번에 ----

export type Ctx<I> = {
  input: I;
  req: Request;
  c: PoolClient;
  tenantId: number;
  shopSlug: string | null;
  user: SessionUser | null;
  ip: string | null;
};
export type AuthRule = 'public' | 'user' | { roles: string[] };

/**
 * auth: 'public'(로그인 불필요) / 'user'(로그인) / { roles }(역할 중 하나).
 * 관리자 역할을 요구하면 2단계 인증을 통과한 세션만 허용합니다.
 * run 이 예외를 던지면 트랜잭션 전체가 취소됩니다. 실패를 기록하고 싶으면(예: 로그인 실패 횟수) 예외 대신 err() 를 돌려주세요.
 */
export function route<I>(opts: { schema?: ZodType<I>; auth: AuthRule }, run: (ctx: Ctx<I>) => Promise<Response>) {
  return async (req: Request) => {
    try {
      const input = await parseInput(opts.schema ?? null, req);
      const site = await tenantOf(req);
      return await withTenant(site.tenantId, async (c) => {
        const token = readCookie(req);
        const user = token ? await loadSession(c, token) : null;
        if (opts.auth !== 'public') {
          if (!user) throw new ApiError(401, 'LOGIN_REQUIRED', '로그인이 필요합니다');
          if (typeof opts.auth === 'object') {
            if (!opts.auth.roles.some((r) => user.roles.includes(r))) throw new ApiError(403, 'FORBIDDEN', '권한이 없습니다');
            if (opts.auth.roles.some((r) => r === 'admin' || r === 'platform_admin') && isAdmin(user.roles) && !user.mfaOk)
              throw new ApiError(403, 'MFA_REQUIRED', '2단계 인증이 필요합니다');
          }
        }
        return run({ input, req, c, tenantId: site.tenantId, shopSlug: site.shopSlug, user, ip: clientIp(req) });
      });
    } catch (e) {
      return fail(e);
    }
  };
}

export function requireUser(u: SessionUser | null): SessionUser {
  if (!u) throw new ApiError(401, 'LOGIN_REQUIRED', '로그인이 필요합니다');
  return u;
}
