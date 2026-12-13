'use strict';
// 날짜 계산 도우미. 날짜는 모두 'YYYY-MM-DD' 문자열(한국 시간 기준)로 다룸
const { isYmd } = require('../validate');

// 'YYYY-MM-DD' 또는 'YYYYMMDD' → 'YYYY-MM-DD' (잘못되면 null)
function toIso(s) {
  const d = String(s ?? '').replace(/-/g, '');
  if (!isYmd(d)) return null;
  return `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
}

const parts = (iso) => iso.split('-').map(Number);

function addDays(iso, n) {
  const [y, m, d] = parts(iso);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function diffDays(fromIso, toIsoStr) {
  const [a, b] = [fromIso, toIsoStr].map((s) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d); });
  return Math.round((b - a) / 86400000);
}

const weekday = (iso) => { const [y, m, d] = parts(iso); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };

// 한국 시간 기준 오늘
function kstToday(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function kstDate(date) {
  return kstToday(date instanceof Date ? date : new Date(date));
}

// 기한이 토·일·공휴일이면 다음 영업일 (국세기본법 기한 특례)
function nextBusinessDay(iso, holidays = new Set()) {
  let d = iso;
  while (weekday(d) === 0 || weekday(d) === 6 || holidays.has(d)) d = addDays(d, 1);
  return d;
}

// 세금계산서 발급 기한: 작성월의 다음 달 10일 (휴일 조정 전)
function invoiceDeadlineRaw(writeDateYmd) {
  const y = Number(writeDateYmd.slice(0, 4));
  const m = Number(writeDateYmd.slice(4, 6));
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-10`;
}

// 'HH:MM' 또는 'HH:MM:SS' → 'HH:MM' (잘못되면 null)
function toTime(s) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/.exec(String(s ?? ''));
  return m ? `${m[1]}:${m[2]}` : null;
}

module.exports = { toIso, addDays, diffDays, weekday, kstToday, kstDate, nextBusinessDay, invoiceDeadlineRaw, toTime };
