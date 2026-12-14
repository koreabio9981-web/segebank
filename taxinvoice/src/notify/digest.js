'use strict';
// "오늘 챙길 일정" 메일 본문 만들기 (텍스트 + HTML)
const { CATEGORIES } = require('../calendar/service');

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function dLabel(daysLeft) {
  if (daysLeft < 0) return `${-daysLeft}일 지남`;
  if (daysLeft === 0) return '오늘';
  return `D-${daysLeft}`;
}

// reminders: calendar.dueReminders() 결과
function buildDigest({ date, reminders, heading = '세금계산서 업무' }) {
  const groups = [
    { label: '기한 지남', items: reminders.filter((r) => r.days_left < 0) },
    { label: '오늘', items: reminders.filter((r) => r.days_left === 0) },
    { label: '다가오는 일정', items: reminders.filter((r) => r.days_left > 0) },
  ].filter((g) => g.items.length);

  const overdue = reminders.filter((r) => r.days_left < 0).length;
  const subject = `[${heading}] ${date} 챙길 일정 ${reminders.length}건${overdue ? ` (기한 지남 ${overdue}건)` : ''}`;

  const line = (r) => `${r.start_date} (${dLabel(r.days_left)}) [${CATEGORIES[r.category] || r.category}] ${r.title}`;
  const text = [
    `${date} 기준 챙길 일정입니다.`, '',
    ...groups.flatMap((g) => [`■ ${g.label} (${g.items.length}건)`, ...g.items.map((r) => `  - ${line(r)}`), '']),
    '일정을 마치면 세금계산서를 발급하거나 캘린더에서 완료로 바꾸세요.',
    '이 메일은 자동 발송됩니다.',
  ].join('\n');

  const row = (r) => `<tr>
      <td style="padding:4px 8px;white-space:nowrap">${escHtml(r.start_date)}</td>
      <td style="padding:4px 8px;white-space:nowrap;${r.days_left < 0 ? 'color:#b42318;font-weight:bold' : ''}">${escHtml(dLabel(r.days_left))}</td>
      <td style="padding:4px 8px;white-space:nowrap">${escHtml(CATEGORIES[r.category] || r.category)}</td>
      <td style="padding:4px 8px">${escHtml(r.title)}</td></tr>`;
  const html = `<div style="font-family:sans-serif;font-size:14px">
  <p>${escHtml(date)} 기준 챙길 일정입니다.</p>
  ${groups.map((g) => `<h3 style="margin:16px 0 4px">${escHtml(g.label)} (${g.items.length}건)</h3>
  <table style="border-collapse:collapse">${g.items.map(row).join('')}</table>`).join('\n')}
  <p style="color:#666;margin-top:16px">일정을 마치면 세금계산서를 발급하거나 캘린더에서 완료로 바꾸세요. 이 메일은 자동 발송됩니다.</p>
</div>`;
  return { subject, text, html };
}

module.exports = { buildDigest, escHtml, dLabel };
