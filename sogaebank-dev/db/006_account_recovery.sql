-- 006: 아이디 찾기 · 비밀번호 재설정 (ACC-2)
-- 기준: DEV_DESIGN 15장(비밀번호 argon2id·5회 잠금), 8-1 "인증·가입: 공개(요청 횟수 제한)"
--   - 휴대폰 본인인증은 가입 임시 세션(signup_drafts)을 그대로 쓰되, 흐름 'RECOVERY'(찾기 전용)로 구분합니다.
--     → 찾기용 인증 결과로 휴대폰 로그인·가입을 할 수 없고, 그 반대도 안 됩니다.
--   - 재설정 토큰: 무작위 원문은 화면에 한 번만 주고 DB 에는 sha256 만 저장. 15분, 한 번만 사용.

ALTER TABLE signup_drafts DROP CONSTRAINT signup_drafts_flow_check;
ALTER TABLE signup_drafts ADD CONSTRAINT signup_drafts_flow_check
  CHECK (flow IN ('GENERAL','CONSUMER','LOGIN','RECOVERY'));

-- 비밀번호 재설정에서 아이디·본인인증이 맞지 않은 횟수 (같은 사이트·같은 번호, 1시간 기준)
ALTER TABLE identity_attempts DROP CONSTRAINT identity_attempts_kind_check;
ALTER TABLE identity_attempts ADD CONSTRAINT identity_attempts_kind_check
  CHECK (kind IN ('SEND','VERIFY_FAIL','VERIFY_OK','RESET_FAIL'));

CREATE TABLE password_resets (
  id_hash CHAR(64) PRIMARY KEY,                     -- sha256(토큰 원문)
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  ip INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,                  -- 만든 뒤 15분
  used_at TIMESTAMPTZ                               -- 사용했거나 새 토큰이 나와 무효가 된 시각
);
CREATE INDEX password_resets_user ON password_resets (tenant_id, user_id) WHERE used_at IS NULL;

ALTER TABLE password_resets ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON password_resets USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);

-- 앱 계정이 이미 있으면(이미 준비된 DB 에 나중에 적용하는 경우) 권한을 줍니다. 새 DB 는 create-app-role.sql 이 줍니다.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgb_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON password_resets TO sgb_app;
  END IF;
END $$;
