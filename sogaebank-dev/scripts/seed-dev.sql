-- 로컬 개발용 최소 데이터 (운영에 넣지 않음)
-- 개발 사이트는 판매원·PV 화면을 만들고 확인해야 하므로 mlm 을 켭니다(운영 기본값은 db/001 의 mlm:false, 등록증 후 켬).
-- 이미 있는 DB 에도 반영되도록 mlm 값만 덮어씀(다른 기능 값은 그대로).
INSERT INTO tenants (id, name, status, features)
VALUES (1, '소개뱅크', 'SETUP', '{"mlm":true,"seller":true,"member_shop":false,"points":false}')
ON CONFLICT (id) DO UPDATE SET features = tenants.features || '{"mlm":true}'::jsonb;
SELECT setval(pg_get_serial_sequence('tenants', 'id'), GREATEST((SELECT max(id) FROM tenants), 1));
INSERT INTO domains (host, tenant_id, status) VALUES ('localhost', 1, 'ACTIVE'), ('sogaebank.test', 1, 'ACTIVE')
ON CONFLICT (host) DO NOTHING;
