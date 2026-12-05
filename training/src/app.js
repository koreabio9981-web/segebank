// 소개뱅크 법정의무교육 관리 API
// - 직원 / 교육 / 수료 기록 관리
// - 교육 담당 관리자(training_manager)와 개인정보보호책임자(privacy_officer)를
//   언제든 다른 직원으로 "재지정"할 수 있고, 지정 이력은 지우지 않고 모두 남김.
const express = require('express');
const crypto = require('crypto');
const path = require('path');

const ROLES = {
  training_manager: { label: '교육 담당 관리자', issuesToken: true },
  privacy_officer: { label: '개인정보보호책임자', issuesToken: false },
};
const JOB_TYPES = ['dev', 'sales', 'office'];

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const today = () => new Date().toISOString().slice(0, 10);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

function safeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

// 교육 주기에 맞는 기간 코드: 연 1회 → '2026', 반기 → '2026-H1' / '2026-H2'
function periodOf(course, dateStr) {
  const year = dateStr.slice(0, 4);
  if (course.cycle === 'half') return `${year}-${Number(dateStr.slice(5, 7)) <= 6 ? 'H1' : 'H2'}`;
  return year;
}

function createApp({ store, bootstrapToken }) {
  const app = express();
  app.use(express.json({ limit: '100kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const db = () => store.data;
  const findEmployee = (id) => db().employees.find((e) => e.id === id);
  const currentDesignation = (role) => db().designations.find((d) => d.role === role && !d.endedAt);

  // ── 인증: 현재 교육 담당 관리자의 토큰, 또는 대표가 보관하는 비상 토큰 ──
  function authenticate(req) {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) return null;
    const hash = sha256(token);
    const cur = currentDesignation('training_manager');
    if (cur && safeEqualHex(cur.tokenHash, hash)) {
      const emp = findEmployee(cur.employeeId);
      if (emp && emp.active) return { type: 'manager', employeeId: emp.id, name: emp.name };
    }
    if (bootstrapToken && safeEqualHex(sha256(bootstrapToken), hash)) return { type: 'bootstrap', name: '비상관리(대표)' };
    return null;
  }

  function requireAuth(req, res, next) {
    const actor = authenticate(req);
    if (!actor) return res.status(401).json({ error: '관리자 토큰이 없거나 유효하지 않습니다.' });
    req.actor = actor;
    next();
  }

  app.get('/healthz', (req, res) => res.json({ ok: true }));
  app.use('/api', requireAuth);

  app.get('/api/me', (req, res) => res.json(req.actor));

  // ── 직원 ──
  app.get('/api/employees', (req, res) => res.json(db().employees));

  app.post('/api/employees', (req, res) => {
    const { name, dept = '', jobType, isExecutive = false, joinedAt = today() } = req.body || {};
    if (!name || typeof name !== 'string') return res.status(400).json({ error: 'name은 필수입니다.' });
    if (!JOB_TYPES.includes(jobType)) return res.status(400).json({ error: `jobType은 ${JOB_TYPES.join(', ')} 중 하나입니다.` });
    if (!isDate(joinedAt)) return res.status(400).json({ error: 'joinedAt 형식은 YYYY-MM-DD 입니다.' });
    const emp = { id: store.nextId('emp'), name: name.trim(), dept, jobType, isExecutive: !!isExecutive, active: true, joinedAt };
    db().employees.push(emp);
    store.save();
    res.status(201).json(emp);
  });

  app.patch('/api/employees/:id', (req, res) => {
    const emp = findEmployee(req.params.id);
    if (!emp) return res.status(404).json({ error: '직원을 찾을 수 없습니다.' });
    const { name, dept, jobType, isExecutive, active } = req.body || {};
    if (jobType !== undefined && !JOB_TYPES.includes(jobType)) return res.status(400).json({ error: 'jobType 값이 올바르지 않습니다.' });
    if (name !== undefined) emp.name = String(name).trim();
    if (dept !== undefined) emp.dept = String(dept);
    if (jobType !== undefined) emp.jobType = jobType;
    if (isExecutive !== undefined) emp.isExecutive = !!isExecutive;
    if (active !== undefined) emp.active = !!active;
    store.save();
    // 퇴사 처리된 직원이 담당자였다면 재지정이 필요하다고 알려 줌
    const vacated = Object.keys(ROLES).filter((r) => currentDesignation(r)?.employeeId === emp.id && !emp.active);
    res.json({ ...emp, needsReassignment: vacated });
  });

  // ── 교육 ──
  app.get('/api/courses', (req, res) => res.json(db().courses));

  app.patch('/api/courses/:id', (req, res) => {
    const course = db().courses.find((c) => c.id === req.params.id);
    if (!course) return res.status(404).json({ error: '교육을 찾을 수 없습니다.' });
    if (req.body?.active !== undefined) course.active = !!req.body.active; // 예: 산업안전보건교육 의무 확인 후 활성화
    if (req.body?.note !== undefined) course.note = String(req.body.note);
    store.save();
    res.json(course);
  });

  // ── 수료 기록 ──
  app.post('/api/completions', (req, res) => {
    const { employeeId, courseId, completedAt = today(), method = '', evidence = '' } = req.body || {};
    const emp = findEmployee(employeeId);
    const course = db().courses.find((c) => c.id === courseId);
    if (!emp) return res.status(400).json({ error: 'employeeId가 올바르지 않습니다.' });
    if (!course) return res.status(400).json({ error: 'courseId가 올바르지 않습니다.' });
    if (!isDate(completedAt)) return res.status(400).json({ error: 'completedAt 형식은 YYYY-MM-DD 입니다.' });
    const period = periodOf(course, completedAt);
    if (db().completions.some((c) => c.employeeId === employeeId && c.courseId === courseId && c.period === period)) {
      return res.status(409).json({ error: `이미 ${period} 기간 수료 기록이 있습니다.` });
    }
    const rec = {
      id: store.nextId('cmp'), employeeId, courseId, completedAt, period,
      method: String(method), evidence: String(evidence), recordedBy: req.actor.name, recordedAt: new Date().toISOString(),
    };
    db().completions.push(rec);
    store.save();
    res.status(201).json(rec);
  });

  app.get('/api/completions', (req, res) => {
    const { employeeId, courseId } = req.query;
    res.json(db().completions.filter((c) => (!employeeId || c.employeeId === employeeId) && (!courseId || c.courseId === courseId)));
  });

  // ── 이수 현황: 교육별로 대상자, 수료자, 미수료자 ──
  app.get('/api/status', (req, res) => {
    const year = String(req.query.year || today().slice(0, 4));
    if (!/^\d{4}$/.test(year)) return res.status(400).json({ error: 'year 형식은 YYYY 입니다.' });
    const result = [];
    for (const course of db().courses.filter((c) => c.active)) {
      const periods = course.cycle === 'half' ? [`${year}-H1`, `${year}-H2`] : [year];
      for (const period of periods) {
        const periodEnd = period.endsWith('H1') ? `${year}-06-30` : `${year}-12-31`;
        const targets = db().employees.filter((e) =>
          e.active && e.joinedAt <= periodEnd &&
          (course.targets === 'all' || course.targets.includes(e.jobType)) &&
          (!e.isExecutive || course.includeExecutives));
        const done = new Set(db().completions.filter((c) => c.courseId === course.id && c.period === period).map((c) => c.employeeId));
        const missing = targets.filter((e) => !done.has(e.id));
        result.push({
          courseId: course.id, name: course.name, period,
          targetCount: targets.length, completedCount: targets.length - missing.length,
          missing: missing.map((e) => ({ id: e.id, name: e.name, dept: e.dept })),
        });
      }
    }
    res.json({ year, courses: result });
  });

  // ── 담당자 지정 / 재지정 ──
  app.get('/api/designations', (req, res) => {
    const current = {};
    const vacancies = [];
    for (const role of Object.keys(ROLES)) {
      const d = currentDesignation(role);
      const emp = d && findEmployee(d.employeeId);
      current[role] = d ? { employeeId: d.employeeId, name: emp?.name, startedAt: d.startedAt, active: !!emp?.active } : null;
      if (!d || !emp?.active) vacancies.push(role);
    }
    const history = db().designations.map(({ tokenHash, ...rest }) => rest); // 토큰 해시는 외부로 내보내지 않음
    res.json({ roles: ROLES, current, vacancies, history });
  });

  app.post('/api/designations/:role/reassign', (req, res) => {
    const { role } = req.params;
    if (!ROLES[role]) return res.status(404).json({ error: `알 수 없는 역할입니다. (${Object.keys(ROLES).join(', ')})` });
    const { employeeId, reason, effectiveDate = today() } = req.body || {};
    const emp = findEmployee(employeeId);
    if (!emp || !emp.active) return res.status(400).json({ error: '재직 중인 직원만 지정할 수 있습니다.' });
    if (!reason || !String(reason).trim()) return res.status(400).json({ error: '재지정 사유(reason)는 필수입니다.' });
    if (!isDate(effectiveDate)) return res.status(400).json({ error: 'effectiveDate 형식은 YYYY-MM-DD 입니다.' });

    // 기존 담당자는 지우지 않고 종료일만 기록 (감독기관 점검 시 이력 증빙)
    const prev = currentDesignation(role);
    if (prev) prev.endedAt = effectiveDate;

    let token = null;
    const rec = {
      id: store.nextId('dsg'), role, employeeId, startedAt: effectiveDate, endedAt: null,
      reason: String(reason).trim(), assignedBy: req.actor.name, assignedAt: new Date().toISOString(),
      previousEmployeeId: prev?.employeeId || null,
    };
    if (ROLES[role].issuesToken) {
      token = crypto.randomBytes(24).toString('base64url');
      rec.tokenHash = sha256(token); // 원문은 저장하지 않음. 이전 담당자 토큰은 즉시 무효
    }
    db().designations.push(rec);
    store.save();

    const { tokenHash, ...publicRec } = rec;
    res.status(201).json({
      designation: publicRec,
      ...(token && { token, notice: '이 토큰은 지금 한 번만 표시됩니다. 새 담당자에게 안전하게 전달하세요.' }),
    });
  });

  return app;
}

module.exports = { createApp, periodOf, ROLES };
