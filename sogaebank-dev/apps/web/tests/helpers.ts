import pg from 'pg';
import { hash } from '@node-rs/argon2';

export const owner = () => new pg.Pool({ connectionString: process.env.TEST_DB_OWNER_URL, max: 2 });

let seq = 0;
/** 테스트용 회원 만들기 (표 주인 계정으로 직접 넣음) */
export async function makeUser(db: pg.Pool, opt: { tenantId?: number; roles?: string[]; password?: string; loginId?: string } = {}) {
  const loginId = opt.loginId ?? `u${Date.now().toString(36)}${seq++}`;
  const { rows } = await db.query(
    `INSERT INTO users (tenant_id, login_id, password_hash, name, roles) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [opt.tenantId ?? 1, loginId, await hash(opt.password ?? 'Passw0rd!'), '테스트', opt.roles ?? ['member']],
  );
  return { id: Number(rows[0].id), loginId, password: opt.password ?? 'Passw0rd!' };
}

/** 라우트 함수를 직접 부르기 위한 요청 만들기 */
export function req(
  path: string,
  opt: { method?: string; body?: unknown; cookie?: string | null; host?: string; headers?: Record<string, string> } = {},
) {
  const headers: Record<string, string> = { host: opt.host ?? 'localhost', ...(opt.headers ?? {}) };
  if (opt.body !== undefined) headers['content-type'] = 'application/json';
  if (opt.cookie) headers.cookie = opt.cookie;
  return new Request(`http://${opt.host ?? 'localhost'}${path}`, {
    method: opt.method ?? (opt.body === undefined ? 'GET' : 'POST'),
    headers,
    body: opt.body === undefined ? undefined : JSON.stringify(opt.body),
  });
}

export const cookieOf = (res: Response) => res.headers.get('set-cookie')?.split(';')[0] ?? null;
export const json = async (res: Response) => (await res.json()) as any;
