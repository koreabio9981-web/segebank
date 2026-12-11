-- 003: S1 기반 (로그인 세션 · 같은 요청 두 번 막기 · 접속 주소 → 사이트)
-- 기준: docs/DEV_DESIGN.md 8-2, 15장 / docs/KICKOFF.md 4장 AUTH-1·2, TEN-1, IDEM-1

-- ========== 로그인 세션 ==========
-- 쿠키에는 무작위 토큰 원문, DB에는 sha256 값만 저장합니다(DB가 새어도 세션을 훔칠 수 없음).
CREATE TABLE sessions (
  id_hash CHAR(64) PRIMARY KEY,
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  mfa_ok BOOLEAN NOT NULL DEFAULT false,           -- 관리자: 2단계 인증 통과 여부
  idle_minutes SMALLINT NOT NULL,                  -- 미사용 자동 로그아웃(관리자 15, 회원 30)
  ip INET, user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);
CREATE INDEX sessions_user ON sessions (tenant_id, user_id) WHERE revoked_at IS NULL;

-- ========== 같은 요청 두 번 막기 (Idempotency-Key) ==========
CREATE TABLE idempotency_keys (
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  key VARCHAR(80) NOT NULL,
  request_hash CHAR(64) NOT NULL,                  -- 같은 키로 다른 내용을 보내면 거부
  status_code SMALLINT,
  response JSONB,                                  -- NULL = 처리 중
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id, key)
);

-- ========== 마이그레이션 기록 (scripts/migrate.mjs 가 사용) ==========
CREATE TABLE IF NOT EXISTS schema_migrations (
  name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sessions USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
CREATE POLICY tenant_isolation ON idempotency_keys USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);

-- ========== 접속 주소 → 사이트 ==========
-- domains 표는 RLS 대상이라, 사이트를 모르는 첫 요청에서는 읽을 수 없습니다.
-- 그래서 표 주인 권한으로 실행되는 함수(SECURITY DEFINER)로 "주소 → 사이트 번호, 개인몰 주소"만 돌려줍니다.
--   sogaebank.com        → (1, NULL)      domains 에 ACTIVE 로 등록
--   kim01.sogaebank.com  → (1, 'kim01')   바로 위 주소가 등록돼 있으면 첫 칸을 개인몰 주소로 봄
CREATE OR REPLACE FUNCTION resolve_tenant(p_host TEXT)
RETURNS TABLE (tenant_id BIGINT, shop_slug TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE h TEXT := lower(split_part(p_host, ':', 1));
BEGIN
  RETURN QUERY SELECT d.tenant_id, NULL::TEXT FROM domains d
    WHERE d.host = h AND d.status = 'ACTIVE' AND d.storefront_id IS NULL;
  IF FOUND THEN RETURN; END IF;
  IF position('.' IN h) > 0 THEN
    RETURN QUERY SELECT d.tenant_id, split_part(h, '.', 1) FROM domains d
      WHERE d.host = substr(h, position('.' IN h) + 1) AND d.status = 'ACTIVE' AND d.storefront_id IS NULL
        AND split_part(h, '.', 1) ~ '^[a-z0-9]([a-z0-9-]{1,18})[a-z0-9]$'
        AND split_part(h, '.', 1) NOT IN ('www', 'api', 'admin', 'seller', 'office', 'app');
  END IF;
END $$;
REVOKE ALL ON FUNCTION resolve_tenant(TEXT) FROM PUBLIC;
