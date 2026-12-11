-- 앱 전용 DB 계정 (KICKOFF 4장 INF-4)
-- 표 주인·슈퍼유저 계정은 RLS를 건너뛰므로, 웹 서버는 반드시 이 계정으로 접속합니다.
-- 사용: psql (표 주인 계정) -v app_password='비밀번호' -f scripts/create-app-role.sql
--       운영 비밀번호는 Secrets Manager 에 두고 저장소에 적지 않습니다.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sgb_app') THEN CREATE ROLE sgb_app LOGIN; END IF;
END $$;
ALTER ROLE sgb_app PASSWORD :'app_password';
GRANT USAGE ON SCHEMA public TO sgb_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO sgb_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO sgb_app;
GRANT EXECUTE ON FUNCTION resolve_tenant(TEXT) TO sgb_app;
-- 원장 표는 추가만 (DEV_DESIGN 6-1 규칙 5)
REVOKE UPDATE, DELETE ON earnings_ledger, point_tx, audit_logs FROM sgb_app;
-- 마이그레이션 기록은 읽기만
REVOKE INSERT, UPDATE, DELETE ON schema_migrations FROM sgb_app;
