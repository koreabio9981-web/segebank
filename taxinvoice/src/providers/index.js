'use strict';
const { createMockProvider } = require('./mock');
const { createPopbillProvider } = require('./popbill');

function createProviderFromEnv(env = process.env) {
  const kind = env.TAXINVOICE_PROVIDER || 'mock';
  if (kind === 'mock') {
    if (env.NODE_ENV === 'production') throw new Error('운영 환경에서 mock 연동은 사용할 수 없습니다.');
    return createMockProvider();
  }
  if (kind === 'popbill') {
    return createPopbillProvider({
      linkId: env.POPBILL_LINK_ID,
      secretKey: env.POPBILL_SECRET_KEY,
      isTest: env.POPBILL_IS_TEST !== 'false',
    });
  }
  throw new Error(`알 수 없는 TAXINVOICE_PROVIDER: ${kind}`);
}

module.exports = { createProviderFromEnv, createMockProvider, createPopbillProvider };
