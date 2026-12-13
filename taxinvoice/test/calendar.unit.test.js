'use strict';
const test = require('node:test');
const assert = require('node:assert');
const d = require('../src/calendar/dates');
const { renderIcs, fold, kstToUtcStamp } = require('../src/calendar/ics');

test('날짜 계산', () => {
  assert.strictEqual(d.toIso('20261213'), '2026-12-13');
  assert.strictEqual(d.toIso('2026-02-30'), null);
  assert.strictEqual(d.addDays('2026-12-31', 1), '2027-01-01');
  assert.strictEqual(d.diffDays('2026-12-01', '2027-01-01'), 31);
  assert.strictEqual(d.kstToday(new Date('2026-12-13T15:30:00Z')), '2026-12-14'); // 한국은 이미 다음 날
  assert.strictEqual(d.invoiceDeadlineRaw('20261215'), '2027-01-10');
  assert.strictEqual(d.invoiceDeadlineRaw('20261105'), '2026-12-10');
  assert.strictEqual(d.toTime('9:00'), null);
  assert.strictEqual(d.toTime('09:30:00'), '09:30');
});

test('다음 영업일: 토·일·공휴일이면 미룸', () => {
  assert.strictEqual(d.nextBusinessDay('2027-01-10'), '2027-01-11'); // 일요일
  assert.strictEqual(d.nextBusinessDay('2027-04-10'), '2027-04-12'); // 토요일
  assert.strictEqual(d.nextBusinessDay('2026-12-10'), '2026-12-10'); // 목요일
  assert.strictEqual(d.nextBusinessDay('2027-01-11', new Set(['2027-01-11', '2027-01-12'])), '2027-01-13');
});

test('ics: 한 줄 75바이트, 한글이 잘리지 않음', () => {
  const long = `SUMMARY:${'세금계산서 발급 기한 '.repeat(10)}`;
  const folded = fold(long);
  for (const line of folded.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  assert.strictEqual(folded.split('\r\n').map((l, i) => (i ? l.slice(1) : l)).join(''), long);
  assert.ok(!folded.includes('�'));
});

test('ics: 일정 변환', () => {
  assert.strictEqual(kstToUtcStamp('2026-12-14', '09:30'), '20261214T003000Z');
  assert.strictEqual(kstToUtcStamp('2026-12-14', '08:00'), '20261213T230000Z'); // 전날로 넘어감
  const out = renderIcs([
    { id: 1, category: 'INVOICE_DEADLINE', title: '발급 기한 · 구매(주), 서울; 본점', description: '공급가액 100,000원',
      start_date: '2027-01-11', start_time: null, end_date: null, end_time: null, remind_days: 3, status: 'OPEN',
      updated_at: new Date('2026-12-13T00:00:00Z') },
    { id: 2, category: 'CUSTOM', title: '세무사 미팅', start_date: '2026-12-14', start_time: '09:30', end_date: null,
      end_time: '10:30', remind_days: 0, status: 'DONE' },
    { id: 3, category: 'CUSTOM', title: '취소된 일정', start_date: '2026-12-15', start_time: '14:00', end_date: null,
      end_time: null, remind_days: 1, status: 'CANCELED' },
  ]);
  assert.ok(out.startsWith('BEGIN:VCALENDAR\r\n') && out.endsWith('END:VCALENDAR\r\n'));
  assert.match(out, /DTSTART;VALUE=DATE:20270111\r\nDTEND;VALUE=DATE:20270112/);
  assert.match(out, /SUMMARY:발급 기한 · 구매\(주\)\\, 서울\; 본점/); // 쉼표·세미콜론 이스케이프
  assert.match(out, /TRIGGER:-P3D/);
  assert.ok(!out.includes('100,000'), '구독 피드에 금액(설명)이 나가면 안 됨');
  assert.match(out, /DTSTART:20261214T003000Z\r\nDTEND:20261214T013000Z/);
  assert.match(out, /SUMMARY:\[완료\] 세무사 미팅/);
  assert.match(out, /DURATION:PT1H/);
  assert.match(out, /STATUS:CANCELLED/);
  assert.strictEqual((out.match(/BEGIN:VALARM/g) || []).length, 1); // 열린 일정만 알림
});
