'use strict';
// 단독 실행용 서버(시험·관리자용). 기존 앱에 붙일 때는 src/index.js 를 사용
const crypto = require('crypto');
const express = require('express');
const { createPool } = require('./db');
const { createProviderFromEnv } = require('./providers');
const { createTaxInvoiceService } = require('./service');
const { createTaxInvoiceRouter } = require('./routes');

const token = process.env.TAXINVOICE_ADMIN_TOKEN || '';
if (token.length < 32) {
  console.error('TAXINVOICE_ADMIN_TOKEN 을 32자 이상으로 설정하세요. 예: openssl rand -hex 32');
  process.exit(1);
}

// 관리자 토큰만 확인하는 단순 권한 검사. 고객사 로그인이 붙으면 issuerId 비교로 교체
function authorize(req) {
  const got = Buffer.from(String(req.get('authorization') || '').replace(/^Bearer /, ''));
  const want = Buffer.from(token);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

const pool = createPool();
const service = createTaxInvoiceService({ pool, provider: createProviderFromEnv() });
const app = express();
app.set('trust proxy', 1);
app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/api/tax', createTaxInvoiceRouter({ service, authorize }));

// 10분마다 국세청 전송 결과·응답 유실 건 재확인
setInterval(() => service.syncPending().catch((e) => console.error('[sync]', e.message)), 10 * 60 * 1000).unref();

const port = Number(process.env.PORT || 3100);
app.listen(port, () => console.log(`taxinvoice listening on :${port}`));
