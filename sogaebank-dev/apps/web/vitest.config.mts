import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// 통합 테스트는 실제 PostgreSQL 이 필요합니다: TEST_OWNER_URL (표 주인/슈퍼유저 계정, 테스트 DB를 새로 만듦)
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    globalSetup: ['./tests/global-setup.ts'],
    setupFiles: ['./tests/env.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
