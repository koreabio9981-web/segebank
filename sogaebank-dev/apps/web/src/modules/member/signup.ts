// 회원가입 (ACC-04~08 일반 가입, ACC-18 간편 소비자 가입) · 휴대폰 인증 로그인 (ACC-01)
// 계정(users)은 마지막 단계에서 한 트랜잭션으로 한 번에 만듭니다 (route() 가 트랜잭션을 엶).
import type { PoolClient } from 'pg';
import type { IdentityResult } from '@/integrations';
import { audit } from '@/lib/audit';
import { ApiError } from '@/lib/errors';
import { createSession, isAdmin } from '@/lib/session';
import { hashPassword, passwordProblem } from '@/modules/auth/password';
import { assertStillCurrent, checkSignupAgreements, recordConsents, type Agreement } from '@/modules/consent/terms';
import { createDraft, deleteDraft, saveDraft, type Draft } from './draft';
import { alreadyMember } from './identity';
import { lookupReferrer, referrerById, requireReferrer, type Referrer } from './referral';
import { formatBirth, loginIdProblem } from './rules';

type Meta = { ip: string | null; ua: string | null };

/** 추천 링크 쿠키 → 추천인 (없거나 올바르지 않으면 null: 일반 가입은 추천인 없이도 진행) */
export async function referrerFromCookie(c: PoolClient, tenantId: number, code: string | null): Promise<Referrer | null> {
  if (!code) return null;
  const r = await lookupReferrer(c, tenantId, code);
  return r.ok ? r.referrer : null;
}

// ───── ① 약관 동의 (임시 세션 시작) ─────

export async function startGeneral(
  c: PoolClient,
  tenantId: number,
  agreements: { termsId: number; agreed: boolean }[],
  refCode: string | null,
) {
  const checked = await checkSignupAgreements(c, agreements);
  const ref = await referrerFromCookie(c, tenantId, refCode);
  const { token, draft } = await createDraft(c, tenantId, 'GENERAL', ref ? { id: ref.userId, locked: true } : null);
  await saveDraft(c, draft.idHash, { consents: checked });
  return { token, next: '/signup/verify' };
}

// ───── 아이디 중복 확인 ─────

export async function checkLoginId(c: PoolClient, tenantId: number, id: string): Promise<{ available: boolean; message: string }> {
  const problem = loginIdProblem(id);
  if (problem) return { available: false, message: problem };
  // 탈퇴 회원 아이디도 다시 쓰지 않습니다 (UNIQUE (tenant_id, login_id) 가 상태와 관계없이 막음)
  const { rows } = await c.query('SELECT 1 FROM users WHERE tenant_id = $1 AND login_id = $2', [tenantId, id]);
  return rows[0]
    ? { available: false, message: '이미 사용 중인 아이디입니다' }
    : { available: true, message: '사용할 수 있는 아이디입니다' };
}

// ───── ③ 아이디·비밀번호 ─────

export async function saveAccount(
  c: PoolClient,
  tenantId: number,
  draft: Draft,
  input: { loginId: string; password: string; email: string | null },
) {
  const check = await checkLoginId(c, tenantId, input.loginId);
  if (!check.available) throw new ApiError(400, check.message.includes('사용 중') ? 'ID_TAKEN' : 'INVALID_ID', check.message);
  const problem = passwordProblem(input.password, input.loginId);
  if (problem) throw new ApiError(400, 'WEAK_PASSWORD', problem);
  await saveDraft(c, draft.idHash, {
    account: { loginId: input.loginId, passwordHash: await hashPassword(input.password), email: input.email },
  });
  return { next: '/signup/referrer' };
}

// ───── 진행 상태 (화면이 첫 미완료 단계로 돌려보낼 때 씀) ─────

export async function draftStatus(c: PoolClient, tenantId: number, draft: Draft | null) {
  if (!draft) return { active: false as const };
  let referrer: { code: string; name: string; locked: boolean } | null = null;
  if (draft.referrerId) {
    const r = await referrerById(c, tenantId, draft.referrerId).catch(() => null);
    if (r) referrer = { code: r.code, name: r.maskedName, locked: draft.referrerLocked };
  }
  const steps = { consents: !!draft.consentsAt, identity: !!draft.identityAt, account: !!draft.accountAt };
  const next =
    draft.flow !== 'GENERAL'
      ? null
      : !steps.consents
        ? '/signup/terms'
        : !steps.identity
          ? '/signup/verify'
          : !steps.account
            ? '/signup/account'
            : '/signup/referrer';
  return {
    active: true as const,
    flow: draft.flow,
    steps,
    next,
    referrer,
    identity: draft.identity ? { name: draft.identity.name, birth: formatBirth(draft.identity.birth) } : null,
    loginId: draft.loginId,
  };
}

// ───── 계정 만들기 (공통) ─────

async function createMember(
  c: PoolClient,
  tenantId: number,
  a: {
    memberType: 'GENERAL' | 'CONSUMER';
    identity: IdentityResult;
    loginId: string | null;
    passwordHash: string | null;
    email: string | null;
    referrer: Referrer | null;
    consents: Agreement[];
  },
  meta: Meta,
): Promise<number> {
  const idv = a.identity;
  // 같은 사람이 동시에 두 번 가입하는 경우: 미리 확인 + 고유 색인(users_ci_uq)으로 한 번 더 막음
  const dup = await alreadyMember(c, tenantId, idv.ci);
  if (dup) throw new ApiError(dup.status, dup.code, dup.message);
  await assertStillCurrent(c, a.consents);

  let userId: number;
  await c.query('SAVEPOINT create_user');
  try {
    const { rows } = await c.query(
      `INSERT INTO users (tenant_id, login_id, password_hash, member_type, name, phone, email, birth, ci, di, roles)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::date, $9, $10, '{member}') RETURNING id`,
      [tenantId, a.loginId, a.passwordHash, a.memberType, idv.name, idv.phone, a.email, formatBirth(idv.birth), idv.ci, idv.di],
    );
    userId = Number(rows[0].id);
    await c.query('RELEASE SAVEPOINT create_user');
  } catch (e) {
    await c.query('ROLLBACK TO SAVEPOINT create_user');
    const pe = e as { code?: string; constraint?: string };
    if (pe.code === '23505' && pe.constraint === 'users_ci_uq')
      throw new ApiError(409, 'ALREADY_MEMBER', '이미 가입된 회원입니다. 한 사람은 하나의 아이디만 만들 수 있습니다');
    if (pe.code === '23505') throw new ApiError(409, 'ID_TAKEN', '방금 다른 분이 이 아이디를 사용했습니다. 다른 아이디를 정해 주세요');
    throw e;
  }

  // 추천 경로 = 추천인 경로 + 내 번호 (추천인이 없으면 내 번호만)
  await c.query(
    `INSERT INTO members (user_id, tenant_id, referrer_id, referrer_path)
     SELECT $1::bigint, $2::bigint, $3::bigint,
            CASE WHEN $3::bigint IS NULL THEN $1::bigint::text::ltree
                 ELSE (SELECT COALESCE(referrer_path, user_id::text::ltree) FROM members WHERE user_id = $3::bigint) || $1::bigint::text END`,
    [userId, tenantId, a.referrer?.userId ?? null],
  );
  await recordConsents(c, tenantId, userId, a.consents, meta);
  await audit(c, {
    actorId: userId,
    action: 'member.signup',
    targetType: 'user',
    targetId: userId,
    ip: meta.ip,
    after: {
      memberType: a.memberType,
      referrerId: a.referrer?.userId ?? null,
      consents: a.consents.map((x) => ({ kind: x.kind, version: x.version, agreed: x.agreed })),
    },
  });
  return userId;
}

// ───── ④ 추천인 확인 → 가입 완료 (일반) ─────

export async function completeGeneral(c: PoolClient, tenantId: number, draft: Draft, referrerCode: string | null, meta: Meta) {
  let referrer: Referrer | null = null;
  if (draft.referrerId) {
    // 추천 링크로 들어왔으면 바꿀 수 없음
    if (draft.referrerLocked && referrerCode) {
      const cur = await referrerById(c, tenantId, draft.referrerId);
      if (referrerCode.trim().toLowerCase() !== cur.code)
        throw new ApiError(409, 'REFERRER_LOCKED', '추천 링크로 들어와 추천인을 바꿀 수 없습니다');
    }
    referrer = await referrerById(c, tenantId, draft.referrerId, { lock: true });
  } else if (referrerCode) {
    referrer = await requireReferrer(c, tenantId, referrerCode, { lock: true });
  }
  const userId = await createMember(
    c,
    tenantId,
    {
      memberType: 'GENERAL',
      identity: draft.identity!,
      loginId: draft.loginId,
      passwordHash: draft.passwordHash,
      email: draft.email,
      referrer,
      consents: draft.consents ?? [],
    },
    meta,
  );
  await deleteDraft(c, draft.idHash);
  const token = await createSession(c, tenantId, userId, ['member'], { ...meta, mfaOk: true });
  return {
    token,
    user: { id: userId, loginId: draft.loginId, memberType: 'GENERAL' },
    referrer: referrer ? { code: referrer.code, name: referrer.maskedName } : null,
  };
}

// ───── 간편 소비자 가입 (ACC-18) ─────

/** 간편 가입 임시 세션: 추천 링크(개인몰 주인) 필수 — 추천인 = 개인몰 주인, 변경 불가 (DEV_DESIGN 7장 9) */
export async function startConsumer(c: PoolClient, tenantId: number, refCode: string | null) {
  // TODO(개인몰 S?): 개인몰 주소(shopSlug)로 들어오면 storefronts.owner_user_id 를 추천인으로 고정
  if (!refCode) throw new ApiError(400, 'REFERRER_REQUIRED', '간편 가입은 추천 링크나 개인몰에서만 할 수 있어요');
  const ref = await requireReferrer(c, tenantId, refCode);
  return createDraft(c, tenantId, 'CONSUMER', { id: ref.userId, locked: true });
}

export async function completeConsumer(
  c: PoolClient,
  tenantId: number,
  draft: Draft,
  agreements: { termsId: number; agreed: boolean }[],
  meta: Meta,
) {
  const consents = await checkSignupAgreements(c, agreements);
  if (!draft.referrerId) throw new ApiError(400, 'REFERRER_REQUIRED', '간편 가입은 추천 링크나 개인몰에서만 할 수 있어요');
  const referrer = await referrerById(c, tenantId, draft.referrerId, { lock: true });
  const userId = await createMember(
    c,
    tenantId,
    {
      memberType: 'CONSUMER',
      identity: draft.identity!,
      loginId: null,
      passwordHash: null,
      email: null,
      referrer,
      consents,
    },
    meta,
  );
  await deleteDraft(c, draft.idHash);
  const token = await createSession(c, tenantId, userId, ['member'], { ...meta, mfaOk: true });
  return { token, user: { id: userId, memberType: 'CONSUMER' }, referrer: { code: referrer.code, name: referrer.maskedName } };
}

// ───── 휴대폰 인증 로그인 (ACC-01 5-1) ─────

export async function loginByPhone(c: PoolClient, tenantId: number, draft: Draft, meta: Meta) {
  const ci = draft.identity!.ci;
  await deleteDraft(c, draft.idHash); // 인증 결과는 한 번만 씀
  const { rows } = await c.query(
    `SELECT id, name, roles, status
       FROM users WHERE tenant_id = $1 AND ci = $2 AND status <> 'LEFT' LIMIT 1`,
    [tenantId, ci],
  );
  const u = rows[0];
  if (!u) return { ok: false as const, status: 404, code: 'NO_MEMBER', message: '이 휴대폰 본인인증 정보로 가입된 회원이 없습니다' };
  if (u.status === 'SUSPENDED')
    return { ok: false as const, status: 403, code: 'ACCOUNT_SUSPENDED', message: '이용이 제한된 계정입니다. 고객센터로 문의해 주세요' };
  if (u.status !== 'ACTIVE')
    return {
      ok: false as const,
      status: 423,
      code: 'ACCOUNT_LOCKED',
      message: '로그인이 잠긴 계정입니다. 비밀번호 찾기로 다시 설정해 주세요',
    };
  // 관리자는 아이디·비밀번호 + 2단계 인증으로만 (휴대폰 인증으로 관리자 세션을 열지 않음)
  if (isAdmin(u.roles))
    return { ok: false as const, status: 403, code: 'ADMIN_ID_LOGIN', message: '관리자는 아이디·비밀번호로 로그인해 주세요' };
  const id = Number(u.id);
  const token = await createSession(c, tenantId, id, u.roles, { ...meta, mfaOk: true });
  await audit(c, { actorId: id, action: 'auth.login_phone', targetType: 'user', targetId: id, ip: meta.ip });
  return { ok: true as const, token, user: { id, name: u.name, roles: u.roles as string[] } };
}
