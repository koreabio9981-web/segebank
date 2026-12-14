#!/usr/bin/env node
'use strict';
// 솔라피 시험 발송: 문자 1건을 보내 설정이 맞는지 확인
// 사용: node scripts/sms_test.js 01012345678            ← 실제 발송 (요금 발생)
//       node scripts/sms_test.js 01012345678 --dry-run  ← 보내지 않고 요청 내용만 출력
// .env 또는 환경변수의 SOLAPI_API_KEY, SOLAPI_API_SECRET, SOLAPI_FROM 사용
const fs = require('fs');
const path = require('path');
const { createSolapiSender, normalizePhone, API_URL } = require('../src/notify/sms');

const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    let v = m[2].replace(/\s+#.*$/, '').trim();
    if (/^'.*'$|^".*"$/.test(v)) v = v.slice(1, -1);
    process.env[m[1]] = v;
  }
}

async function main() {
  const [to, flag] = process.argv.slice(2);
  if (!to) { console.error('사용법: node scripts/sms_test.js <받는 휴대폰 번호> [--dry-run]'); process.exit(2); }
  const dry = flag === '--dry-run';
  const text = `[세금계산서] 솔라피 시험 발송입니다. ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })}`;
  const fetchFn = dry
    ? async (url, opt) => {
      const auth = opt.headers.Authorization.replace(/signature=\w+/, 'signature=(생략)');
      console.log(`[dry-run] POST ${url}\nAuthorization: ${auth}\n${opt.body}`);
      return { ok: true, status: 200, json: async () => ({ groupInfo: { _id: 'DRY-RUN', count: {} }, failedMessageList: [] }) };
    }
    : undefined;
  const sender = createSolapiSender({
    apiKey: process.env.SOLAPI_API_KEY, apiSecret: process.env.SOLAPI_API_SECRET, from: process.env.SOLAPI_FROM,
    ...(fetchFn ? { fetchFn } : {}),
  });
  const r = await sender.send({ to: normalizePhone(to), text });
  console.log(dry ? '보내지 않았습니다 (--dry-run).' : `접수 완료: 그룹 ${r.groupId}, 접수 ${r.accepted}건`);
  if (!dry) console.log(`실제 도착 여부는 솔라피 콘솔 > 메시지 > 발송 내역에서 확인하세요. (${API_URL})`);
  if (r.failed.length) console.log('실패:', r.failed);
}
main().catch((e) => { console.error(`실패: ${e.message}`); process.exit(1); });
