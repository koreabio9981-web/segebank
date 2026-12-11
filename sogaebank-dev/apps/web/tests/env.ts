// 각 테스트 파일 시작 전에 설정 (global-setup 이 만든 DB 주소 사용)
process.env.DATABASE_URL = process.env.TEST_APP_URL;
process.env.DATA_KEY ??= Buffer.alloc(32, 7).toString('base64'); // 테스트 전용 키
