'use strict';
const express = require('express');

/**
 * 일정 API 라우터
 * authorize(req, { issuerId }) — 세금계산서 라우터와 같은 규칙
 *   issuerId 가 null 이면 '전체/회사 공통' 접근 → 관리자만 true
 */
function createCalendarRouter({ calendar, authorize, notifier = null }) {
  if (typeof authorize !== 'function') throw new Error('authorize 함수가 필요합니다.');
  const r = express.Router();
  r.use('/calendar', express.json({ limit: '50kb' }));

  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
  const guard = async (req, issuerId) => {
    const id = issuerId == null || issuerId === '' ? null : Number(issuerId);
    if (id !== null && !Number.isSafeInteger(id)) { const e = new Error('issuerId가 올바르지 않습니다.'); e.status = 400; throw e; }
    if (!(await authorize(req, { issuerId: id }))) { const e = new Error('권한이 없습니다.'); e.status = 403; throw e; }
    return id;
  };
  const loadEvent = async (req) => {
    const ev = await calendar.getEvent(Number(req.params.id));
    await guard(req, ev.issuer_id);
    return ev;
  };

  // 구독 주소: 로그인 대신 주소 안의 토큰으로 확인 (구글 캘린더 서버가 직접 가져감)
  r.get('/calendar/feed/:token.ics', wrap(async (req, res) => {
    const body = await calendar.renderFeed(req.params.token);
    if (!body) return res.status(404).type('text/plain').send('not found');
    res.set('Cache-Control', 'private, max-age=300').type('text/calendar; charset=utf-8').send(body);
  }));

  // 일정 조회: ?from=2026-12-01&to=2026-12-31[&issuerId=&category=&status=]
  r.get('/calendar/events', wrap(async (req, res) => {
    const issuerId = await guard(req, req.query.issuerId);
    res.json(await calendar.listEvents({ ...req.query, issuerId }));
  }));

  r.get('/calendar/events/:id', wrap(async (req, res) => res.json(await loadEvent(req))));

  r.post('/calendar/events', wrap(async (req, res) => {
    const issuerId = await guard(req, req.body && req.body.issuerId);
    res.status(201).json(await calendar.createEvent({ ...req.body, issuerId }));
  }));

  r.patch('/calendar/events/:id', wrap(async (req, res) => {
    const ev = await loadEvent(req);
    res.json(await calendar.updateEvent(ev.id, req.body || {}));
  }));

  r.delete('/calendar/events/:id', wrap(async (req, res) => {
    const ev = await loadEvent(req);
    res.json(await calendar.deleteEvent(ev.id));
  }));

  // 알림 대상(오늘 챙길 일정): ?date=2026-12-13[&issuerId=]
  r.get('/calendar/reminders', wrap(async (req, res) => {
    const issuerId = await guard(req, req.query.issuerId);
    res.json(await calendar.dueReminders({ date: req.query.date, issuerId }));
  }));

  // 자동 일정 즉시 갱신 (관리자)
  r.post('/calendar/sync', wrap(async (req, res) => {
    await guard(req, null);
    res.json(await calendar.syncAuto());
  }));

  // 알림 메일 지금 보내기 (관리자). force=true 면 오늘 이미 보냈어도 다시 발송
  r.post('/calendar/digest', wrap(async (req, res) => {
    await guard(req, null);
    if (!notifier) { const e = new Error('알림 발송 설정(메일 SMTP_HOST 또는 문자 SOLAPI_*)이 없습니다.'); e.status = 409; throw e; }
    res.json(await notifier.sendDailyDigest({ date: req.body.date, force: req.body.force === true }));
  }));

  // 공휴일 관리 (관리자)
  r.get('/calendar/holidays', wrap(async (req, res) => {
    await guard(req, null);
    res.json(await calendar.listHolidays(req.query.year));
  }));
  r.post('/calendar/holidays', wrap(async (req, res) => {
    await guard(req, null);
    res.status(201).json(await calendar.addHoliday(req.body.date, req.body.name));
  }));
  r.delete('/calendar/holidays/:date', wrap(async (req, res) => {
    await guard(req, null);
    res.json(await calendar.removeHoliday(req.params.date));
  }));

  // 구독 주소 발급·폐기
  r.post('/calendar/feeds', wrap(async (req, res) => {
    const issuerId = await guard(req, req.body && req.body.issuerId);
    const feed = await calendar.createFeed({ issuerId, label: req.body.label });
    res.status(201).json({ ...feed, path: `calendar/feed/${feed.token}.ics` });
  }));
  r.delete('/calendar/feeds/:id', wrap(async (req, res) => {
    const feed = await calendar.getFeed(Number(req.params.id));
    await guard(req, feed.issuer_id);
    res.json(await calendar.revokeFeed(feed.id));
  }));

  // eslint-disable-next-line no-unused-vars
  r.use((err, req, res, next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error('[calendar]', err);
    res.status(status).json({ error: status >= 500 ? '서버 오류가 발생했습니다.' : err.message });
  });
  return r;
}

module.exports = { createCalendarRouter };
