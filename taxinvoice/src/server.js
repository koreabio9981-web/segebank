'use strict';
// 단독 실행용 서버(시험·관리자용). 기존 앱에 붙일 때는 src/index.js 를 사용
const crypto = require('crypto');
const express = require('express');
const { createPool } = require('./db');
const { createProviderFromEnv } = require('./providers');
const { createTaxInvoiceService } = require('./service');
const { createTaxInvoiceRouter } = require('./routes');
const { createCalendarService } = require('./calendar/service');
const { createCalendarRouter } = require('./calendar/routes');
const { createNotifier, createTransportFromEnv } = require('./notify/service');
const { createSmsFromEnv } = require('./notify/sms');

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
const calendar = createCalendarService({ pool });

// 알림: 메일은 SMTP_HOST 와 NOTIFY_ADMIN_TO, 문자는 SOLAPI_* 와 NOTIFY_ADMIN_PHONES 가 있을 때만 켬
const transport = process.env.NOTIFY_ADMIN_TO ? createTransportFromEnv() : null;
const sms = createSmsFromEnv();
const notifier = transport || sms
  ? createNotifier({
    pool, calendar, transport, sms,
    from: process.env.NOTIFY_FROM || process.env.SMTP_USER,
    adminTo: process.env.NOTIFY_ADMIN_TO,
    notifyCustomers: process.env.NOTIFY_CUSTOMERS === 'true',
  })
  : null;
if (notifier) {
  const [h, m] = String(process.env.NOTIFY_TIME || '08:30').split(':').map(Number);
  notifier.startDailySchedule({ hour: h, minute: m });
} else {
  console.log('[notify] 알림 꺼짐 (메일: SMTP_HOST·NOTIFY_ADMIN_TO, 문자: SOLAPI_*·NOTIFY_ADMIN_PHONES 미설정)');
}
// 일정 라우터를 먼저: 구독 주소(.ics)는 토큰으로만 확인하므로 세금계산서 라우터의 처리 순서와 섞이지 않게 함
app.use('/api/tax', createCalendarRouter({ calendar, authorize, notifier }));
app.use('/api/tax', createTaxInvoiceRouter({ service, authorize }));

// 10분마다: 국세청 전송 결과·응답 유실 건 재확인 → 자동 일정 갱신
async function periodic() {
  await service.syncPending().catch((e) => console.error('[sync]', e.message));
  await calendar.syncAuto().catch((e) => console.error('[calendar]', e.message));
}
periodic();
setInterval(periodic, 10 * 60 * 1000).unref();

const port = Number(process.env.PORT || 3100);
app.listen(port, () => console.log(`taxinvoice listening on :${port}`));
