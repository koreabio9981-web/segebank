'use strict';
// 매일 아침 "오늘 챙길 일정" 메일 발송
const nodemailer = require('nodemailer');
const { kstToday, toIso } = require('../calendar/dates');
const { ValidationError } = require('../validate');
const { buildDigest } = require('./digest');
const { buildSmsText } = require('./sms');

const EMAIL_RE = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

function parseRecipients(value) {
  const list = String(value || '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const a of list) if (!EMAIL_RE.test(a)) throw new Error(`받는 주소 형식이 올바르지 않습니다: ${a}`);
  return list;
}

// 회사 메일 서버(587, STARTTLS)로 발송. 알림 전용 계정 사용 권장
function createTransportFromEnv(env = process.env) {
  if (!env.SMTP_HOST) return null;
  const port = Number(env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,      // 587 은 반드시 암호화 후 로그인
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 15000,
  });
}

/**
 * transport: nodemailer transport (sendMail 함수가 있는 객체)
 * from: 보내는 주소, adminTo: 관리자 받는 주소 목록(쉼표 구분 문자열 또는 배열)
 * notifyCustomers: true 면 고객사 담당자(issuers.contact_email)에게 자기 회사 일정만 따로 발송
 * sms: { sender: createSolapiSender() 결과, adminPhones: ['010…'] } — 관리자에게 문자도 발송 (선택)
 * 메일과 문자 중 하나 이상은 있어야 함
 */
function createNotifier({ pool, calendar, transport = null, from, adminTo, notifyCustomers = false, sms = null, now = () => new Date(), logger = console }) {
  if (!transport && !sms) throw new Error('메일(transport)이나 문자(sms) 발송 설정이 하나 이상 필요합니다.');
  let admins = [];
  if (transport) {
    if (!from || !EMAIL_RE.test(String(from).replace(/^.*<([^>]+)>$/, '$1'))) throw new Error('보내는 주소(from)가 올바르지 않습니다.');
    admins = Array.isArray(adminTo) ? adminTo : parseRecipients(adminTo);
    if (!admins.length) throw new Error('관리자 받는 주소(adminTo)가 없습니다.');
  }
  if (sms && (!sms.sender || !Array.isArray(sms.adminPhones) || !sms.adminPhones.length)) {
    throw new Error('문자 발송에는 sender 와 adminPhones(관리자 휴대폰 번호)가 필요합니다.');
  }

  // 오늘 이 대상에게 보낼 권리를 '선점'. 이미 보냈거나 다른 서버가 보내는 중이면 false
  async function claim(kind, target, date, force) {
    if (force) {
      await pool.query('DELETE FROM notification_log WHERE kind = $1 AND target = $2 AND sent_date = $3', [kind, target, date]);
    }
    const r = await pool.query(
      `INSERT INTO notification_log (kind, target, sent_date) VALUES ($1, $2, $3)
       ON CONFLICT (kind, target, sent_date) DO UPDATE SET status = 'SENDING', error = NULL, updated_at = now()
         -- 실패한 건은 10분 뒤 재시도, 발송 중 서버가 멈춘 건은 30분 뒤 재시도
         WHERE (notification_log.status = 'FAILED' AND notification_log.updated_at < now() - interval '10 minutes')
            OR (notification_log.status = 'SENDING' AND notification_log.updated_at < now() - interval '30 minutes')
       RETURNING id`, [kind, target, date]);
    return r.rows[0] ? r.rows[0].id : null;
  }

  async function finish(id, status, fields = {}) {
    await pool.query(
      `UPDATE notification_log SET status = $2, recipients = $3, item_count = $4, error = $5, updated_at = now() WHERE id = $1`,
      [id, status, fields.recipients || null, fields.count ?? null, fields.error || null]);
  }

  // channel: 'email' | 'sms'. 기록은 kind 로 나눠서(메일 daily_digest, 문자 daily_sms) 서로 영향 없음
  async function sendOne({ kind, channel = 'email', target, date, to, reminders, heading, force }) {
    const id = await claim(kind, target, date, force);
    if (!id) return { channel, target, status: 'SKIPPED' };
    if (!reminders.length) {
      await finish(id, 'EMPTY', { count: 0 });
      return { channel, target, status: 'EMPTY' };
    }
    try {
      if (channel === 'sms') {
        const r = await sms.sender.send({ to, text: buildSmsText({ date, reminders }) });
        const note = r.failed.length ? `일부 실패: ${r.failed.map((f) => `${f.to} ${f.statusCode}`).join(', ')}` : null;
        await finish(id, 'SENT', { recipients: to.join(', '), count: reminders.length, error: note });
      } else {
        const mail = buildDigest({ date, reminders, heading });
        await transport.sendMail({ from, to: to.join(', '), subject: mail.subject, text: mail.text, html: mail.html });
        await finish(id, 'SENT', { recipients: to.join(', '), count: reminders.length });
      }
      return { channel, target, status: 'SENT', count: reminders.length };
    } catch (err) {
      logger.error(`[notify] ${channel} ${target} 발송 실패: ${err.message}`);
      await finish(id, 'FAILED', { recipients: to.join(', '), count: reminders.length, error: err.message.slice(0, 1000) });
      return { channel, target, status: 'FAILED', error: err.message };
    }
  }

  async function sendDailyDigest({ date, force = false } = {}) {
    const d = date ? toIso(date) : kstToday(now());
    if (!d) throw new ValidationError('date는 YYYY-MM-DD 형식이어야 합니다.');
    const results = [];
    const adminReminders = await calendar.dueReminders({ date: d });
    if (transport) {
      results.push(await sendOne({
        kind: 'daily_digest', target: 'admin', date: d, to: admins, force,
        reminders: adminReminders, heading: '세금계산서 업무',
      }));
    }
    if (sms) {
      results.push(await sendOne({
        kind: 'daily_sms', channel: 'sms', target: 'admin', date: d, to: sms.adminPhones, force,
        reminders: adminReminders,
      }));
    }
    if (transport && notifyCustomers) {
      const { rows } = await pool.query(
        `SELECT id, corp_name, contact_email FROM issuers
         WHERE issuer_type = 'CUSTOMER' AND is_active AND contact_email IS NOT NULL ORDER BY id`);
      for (const c of rows) {
        if (!EMAIL_RE.test(c.contact_email)) { logger.error(`[notify] 고객사 ${c.id} 이메일 형식 오류`); continue; }
        results.push(await sendOne({
          kind: 'daily_digest', target: `issuer:${c.id}`, date: d, to: [c.contact_email], force,
          reminders: await calendar.dueReminders({ date: d, issuerId: c.id }), heading: c.corp_name,
        }));
      }
    }
    return { date: d, results };
  }

  // 매분 확인해서 한국 시간 hh:mm 이 지났고 오늘 아직 안 보냈으면 발송
  function startDailySchedule({ hour = 8, minute = 30, intervalMs = 60 * 1000 } = {}) {
    let running = false;
    const tick = async () => {
      if (running) return;
      const kst = new Date(now().getTime() + 9 * 3600 * 1000);
      if (kst.getUTCHours() * 60 + kst.getUTCMinutes() < hour * 60 + minute) return;
      running = true;
      try {
        const r = await sendDailyDigest();
        const sent = r.results.filter((x) => x.status !== 'SKIPPED');
        if (sent.length) logger.log(`[notify] ${r.date} ${sent.map((x) => `${x.channel}/${x.target}:${x.status}`).join(', ')}`);
      } catch (e) {
        logger.error(`[notify] ${e.message}`);
      } finally {
        running = false;
      }
    };
    const timer = setInterval(tick, intervalMs);
    timer.unref();
    tick();
    return { stop: () => clearInterval(timer), tick };
  }

  return { sendDailyDigest, startDailySchedule };
}

module.exports = { createNotifier, createTransportFromEnv, parseRecipients };
