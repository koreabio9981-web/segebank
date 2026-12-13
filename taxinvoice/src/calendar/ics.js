'use strict';
// iCalendar(.ics) 만들기 — 구글·아웃룩·애플 캘린더 구독용 (RFC 5545)
const { addDays } = require('./dates');

function esc(s) {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

// 한 줄은 75바이트까지. 넘으면 줄을 나누고 다음 줄은 공백 1칸으로 시작 (한글이 중간에 잘리지 않게 글자 단위로)
function fold(line) {
  const out = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    const limit = out.length === 0 ? 75 : 74; // 이어지는 줄은 앞 공백 1바이트 포함
    if (bytes + b > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.map((l, i) => (i === 0 ? l : ` ${l}`)).join('\r\n');
}

const compact = (iso) => iso.replace(/-/g, '');
const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

// 한국 시간(UTC+9) 날짜·시각 → UTC 표기
function kstToUtcStamp(iso, hhmm) {
  const [y, m, d] = iso.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  return stamp(new Date(Date.UTC(y, m - 1, d, hh - 9, mm)));
}

const STATUS = { OPEN: 'CONFIRMED', DONE: 'CONFIRMED', CANCELED: 'CANCELLED' };

function renderIcs(events, { calName = '세금계산서 일정', domain = 'segebank', now = new Date() } = {}) {
  const L = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//segebank//taxinvoice calendar//KO', 'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH', `X-WR-CALNAME:${esc(calName)}`, 'X-WR-TIMEZONE:Asia/Seoul',
  ];
  for (const e of events) {
    L.push('BEGIN:VEVENT', `UID:event-${e.id}@${domain}`,
      `DTSTAMP:${stamp(e.updated_at ? new Date(e.updated_at) : now)}`);
    if (e.start_time) {
      L.push(`DTSTART:${kstToUtcStamp(e.start_date, e.start_time)}`);
      if (e.end_time) {
        L.push(`DTEND:${kstToUtcStamp(e.end_date || e.start_date, e.end_time)}`);
      } else {
        L.push('DURATION:PT1H');
      }
    } else {
      L.push(`DTSTART;VALUE=DATE:${compact(e.start_date)}`,
        `DTEND;VALUE=DATE:${compact(addDays(e.end_date || e.start_date, 1))}`);
    }
    // 개인정보 보호: 구독 피드에는 상세 설명(금액 등)을 넣지 않고 제목만 보냄
    L.push(`SUMMARY:${esc((e.status === 'DONE' ? '[완료] ' : '') + e.title)}`,
      `STATUS:${STATUS[e.status] || 'CONFIRMED'}`, `CATEGORIES:${esc(e.category)}`);
    if (e.status === 'OPEN' && e.remind_days > 0) {
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`,
        `TRIGGER:-P${e.remind_days}D`, 'END:VALARM');
    }
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return `${L.map(fold).join('\r\n')}\r\n`;
}

module.exports = { renderIcs, fold, esc, kstToUtcStamp };
