// 약관 버전 · 동의 기록 (consent 모듈, TECH_SPEC 5장 "동의")
import type { PoolClient } from 'pg';
import { ApiError } from '@/lib/errors';

export type TermsKind = 'SERVICE' | 'PRIVACY_COLLECT' | 'MARKETING' | 'DISTRIBUTOR' | 'SELLER' | 'PRIVACY' | 'BONUS_RULES';

export type CurrentTerms = { id: number; kind: string; version: string; body: string; effectiveFrom: string };

/** 회원가입(일반·간편)에서 받는 약관: 필수 2개 + 선택 1개 */
export const SIGNUP_TERMS: { kind: TermsKind; title: string; required: boolean }[] = [
  { kind: 'SERVICE', title: '이용약관', required: true },
  { kind: 'PRIVACY_COLLECT', title: '개인정보 수집·이용', required: true },
  { kind: 'MARKETING', title: '혜택·이벤트 알림 받기', required: false },
];

export type Agreement = { termsId: number; kind: string; version: string; agreed: boolean };

/** 종류별 지금 시행 중인 최신 버전 */
export async function currentTerms(c: PoolClient): Promise<CurrentTerms[]> {
  const { rows } = await c.query(
    `SELECT DISTINCT ON (kind) id, kind, version, body, effective_from
       FROM terms_versions WHERE effective_from <= now()
      ORDER BY kind, effective_from DESC, id DESC`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    kind: r.kind,
    version: r.version,
    body: r.body,
    effectiveFrom: new Date(r.effective_from).toISOString(),
  }));
}

/**
 * 화면에서 받은 동의(약관 id → 체크 여부)를 지금 시행 중인 가입 약관과 맞춰 봅니다.
 * 필수 약관을 하나라도 동의하지 않았거나, 예전 버전 id 를 보내면 거부합니다.
 */
export async function checkSignupAgreements(c: PoolClient, input: { termsId: number; agreed: boolean }[]): Promise<Agreement[]> {
  const current = await currentTerms(c);
  const byId = new Map(input.map((a) => [a.termsId, a.agreed]));
  const out: Agreement[] = [];
  for (const t of SIGNUP_TERMS) {
    const cur = current.find((x) => x.kind === t.kind);
    if (!cur) {
      if (t.required) throw new ApiError(503, 'TERMS_NOT_READY', '약관을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요');
      continue;
    }
    const agreed = byId.get(cur.id) === true;
    if (t.required && !agreed) {
      const stale = input.some((a) => !current.some((x) => x.id === a.termsId));
      throw stale
        ? new ApiError(409, 'TERMS_CHANGED', '약관이 바뀌었습니다. 다시 확인해 주세요')
        : new ApiError(400, 'TERMS_REQUIRED', '필수 약관에 동의해 주세요');
    }
    out.push({ termsId: cur.id, kind: cur.kind, version: cur.version, agreed });
  }
  return out;
}

/** 계정을 만들 때: 동의한 약관이 아직 현재 버전인지 확인 (가입 중 약관이 바뀌면 다시 동의) */
export async function assertStillCurrent(c: PoolClient, agreements: Agreement[]) {
  const current = await currentTerms(c);
  for (const a of agreements)
    if (!current.some((x) => x.id === a.termsId)) throw new ApiError(409, 'TERMS_CHANGED', '약관이 바뀌었습니다. 다시 확인해 주세요');
}

/** 동의 이력 저장 (동의·미동의 모두 기록) + 광고성 알림 수신 여부 */
export async function recordConsents(
  c: PoolClient,
  tenantId: number,
  userId: number,
  agreements: Agreement[],
  meta: { ip: string | null; ua: string | null },
) {
  for (const a of agreements)
    await c.query(`INSERT INTO consents (tenant_id, user_id, terms_id, agreed, ip, user_agent) VALUES ($1, $2, $3, $4, $5, $6)`, [
      tenantId,
      userId,
      a.termsId,
      a.agreed,
      meta.ip,
      meta.ua?.slice(0, 300) ?? null,
    ]);
  const marketing = agreements.some((a) => a.kind === 'MARKETING' && a.agreed);
  await c.query(
    `INSERT INTO notification_prefs (tenant_id, user_id, marketing, marketing_agreed_at)
     VALUES ($1, $2, $3, CASE WHEN $3 THEN now() END) ON CONFLICT (tenant_id, user_id) DO NOTHING`,
    [tenantId, userId, marketing],
  );
}
