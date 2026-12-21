-- 004: 가입·계정 (ACC-01~08, ACC-18) — 가입 임시 세션, 본인인증 요청 횟수 제한
-- 기준: reference/screens/05_ACCOUNT.md "가입 중 입력값은 서버의 가입 임시 세션(30분)에 보관",
--       DEV_DESIGN 8-1 "인증·가입: 공개(요청 횟수 제한)", 15장

-- ========== 가입 임시 세션 ==========
-- 쿠키 sgb_signup 에 무작위 토큰 원문, DB 에는 sha256 만 저장(세션 표와 같은 방식).
-- 단계는 서버가 기록하므로, 화면에서 단계를 건너뛰어도 다음 API 가 거부합니다.
-- 본인인증 결과(CI·DI·이름·휴대폰·생년월일)는 암호화(identity_enc)해서 보관하고, 계정을 만들면 지웁니다.
CREATE TABLE signup_drafts (
  id_hash CHAR(64) PRIMARY KEY,
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  flow VARCHAR(10) NOT NULL CHECK (flow IN ('GENERAL','CONSUMER','LOGIN')),  -- 일반 가입 / 간편 소비자 가입 / 휴대폰 인증 로그인
  consents JSONB,                                   -- [{termsId, kind, version, agreed}] (① 약관 동의 단계)
  consents_at TIMESTAMPTZ,
  idv_request_id TEXT,                              -- 본인확인 업체 요청 번호 (인증번호 확인 전)
  idv_phone_hash CHAR(64),                          -- 요청 횟수 제한용 sha256(사이트|번호), 번호 원문은 두지 않음
  identity_enc BYTEA,                               -- ② 본인인증 결과(암호화 JSON)
  identity_at TIMESTAMPTZ,
  login_id CITEXT, password_hash TEXT, email CITEXT, -- ③ 아이디·비밀번호 (비밀번호는 argon2id 해시)
  account_at TIMESTAMPTZ,
  referrer_id BIGINT REFERENCES users(id),          -- 추천 링크(쿠키)로 들어온 추천인
  referrer_locked BOOLEAN NOT NULL DEFAULT false,   -- 링크로 들어왔으면 변경 불가
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL                   -- 만든 뒤 30분
);
CREATE INDEX signup_drafts_expires ON signup_drafts (tenant_id, expires_at);

-- ========== 본인인증 요청 기록 (요청 횟수 제한) ==========
-- 같은 사이트·같은 번호로: 인증번호 받기 30초 간격, 1시간 5번 / 인증번호 틀림 1시간 10번
CREATE TABLE identity_attempts (
  id BIGSERIAL PRIMARY KEY,
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  phone_hash CHAR(64) NOT NULL,
  kind VARCHAR(12) NOT NULL CHECK (kind IN ('SEND','VERIFY_FAIL','VERIFY_OK')),
  ip INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX identity_attempts_phone ON identity_attempts (tenant_id, phone_hash, created_at);

-- 휴대폰 인증 로그인·중복 가입 확인에서 CI 로 회원을 찾습니다 (users_ci_uq 는 탈퇴 제외 부분 색인)
-- → 001 의 users_ci_uq 를 그대로 사용

ALTER TABLE signup_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON signup_drafts USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
CREATE POLICY tenant_isolation ON identity_attempts USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);

-- 앱 계정이 이미 있으면(이미 준비된 DB 에 나중에 적용하는 경우) 권한을 줍니다. 새 DB 는 create-app-role.sql 이 줍니다.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgb_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON signup_drafts, identity_attempts TO sgb_app;
    GRANT USAGE, SELECT ON SEQUENCE identity_attempts_id_seq TO sgb_app;
  END IF;
END $$;
