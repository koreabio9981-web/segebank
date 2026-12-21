-- 002: 앱(설치형) + 운영 보강 (001_core.sql 다음에 실행)
-- 기준: docs/DEV_DESIGN.md 5장, reference/app/APP_DESIGN.md 6-2
-- 주의: 001의 notifications 표가 이미 있으므로 새 표를 만들지 않고 칸을 더합니다(앱 알림함 겸용).

-- ========== 앱 설치 기기·푸시 토큰 ==========
CREATE TABLE app_devices (
  id BIGSERIAL PRIMARY KEY,
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  platform VARCHAR(10) NOT NULL CHECK (platform IN ('IOS','ANDROID')),
  push_token TEXT NOT NULL,
  app_version VARCHAR(20) NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,                         -- 로그아웃·탈퇴·비밀번호 변경 시
  UNIQUE (tenant_id, push_token)
);
CREATE INDEX app_devices_user ON app_devices (tenant_id, user_id) WHERE revoked_at IS NULL;

-- ========== 알림 종류별 수신 동의 (광고성은 동의 일시 필수) ==========
CREATE TABLE notification_prefs (
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  order_ship BOOLEAN NOT NULL DEFAULT true,       -- 주문·배송(거래 정보)
  bonus BOOLEAN NOT NULL DEFAULT true,            -- 수당·출금(판매원)
  marketing BOOLEAN NOT NULL DEFAULT false,       -- 광고성 정보
  marketing_night BOOLEAN NOT NULL DEFAULT false, -- 밤 9시~아침 8시 광고 수신
  marketing_agreed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, user_id)
);

-- ========== 기존 notifications 표를 앱 알림함으로도 사용 ==========
ALTER TABLE notifications
  ADD COLUMN kind VARCHAR(10) CHECK (kind IN ('ORDER','SHIP','BONUS','WITHDRAW','NOTICE','MARKETING')),
  ADD COLUMN title TEXT,
  ADD COLUMN body TEXT,
  ADD COLUMN link TEXT,                           -- 누르면 열 앱 안 주소(/p/101 등)
  ADD COLUMN read_at TIMESTAMPTZ;
CREATE INDEX notifications_inbox ON notifications (tenant_id, user_id, created_at DESC) WHERE channel = 'PUSH';

-- ========== 앱 버전(강제 업데이트) ==========
CREATE TABLE app_versions (
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  platform VARCHAR(10) NOT NULL CHECK (platform IN ('IOS','ANDROID')),
  latest VARCHAR(20) NOT NULL,
  minimum VARCHAR(20) NOT NULL,
  store_url TEXT NOT NULL,
  message TEXT,
  PRIMARY KEY (tenant_id, platform)
);

-- ========== 앱 → 웹 화면 로그인 넘겨주기 (1회용 코드, 60초) ==========
CREATE TABLE app_handoff_codes (
  code_hash CHAR(64) PRIMARY KEY,                 -- 코드 원문은 저장하지 않음(sha256)
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  user_id BIGINT NOT NULL REFERENCES users(id),
  device_id BIGINT REFERENCES app_devices(id),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);

-- ========== 공휴일 (발송 기한·출금 영업일 계산) ==========
-- 001에서는 settings.holidays(JSON)였으나 별도 표로 분리(인계서 5장 권장)
CREATE TABLE holidays (
  tenant_id BIGINT NOT NULL REFERENCES tenants(id),
  day DATE NOT NULL,
  name TEXT NOT NULL,
  confirmed_by BIGINT REFERENCES users(id),       -- 운영팀이 매년 12월 확인
  PRIMARY KEY (tenant_id, day)
);

-- RLS: 001과 같은 방식
ALTER TABLE app_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_handoff_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE holidays ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON app_devices USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
CREATE POLICY tenant_isolation ON notification_prefs USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
CREATE POLICY tenant_isolation ON app_versions USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
CREATE POLICY tenant_isolation ON app_handoff_codes USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
CREATE POLICY tenant_isolation ON holidays USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::bigint);
