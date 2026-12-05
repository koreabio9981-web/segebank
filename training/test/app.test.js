const { test } = require('node:test');
const assert = require('node:assert');
const { Store } = require('../src/store');
const { createApp, periodOf } = require('../src/app');

const BOOT = 'bootstrap-token-for-tests-123456';

async function setup() {
  const app = createApp({ store: new Store(null), bootstrapToken: BOOT });
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, token, body) => {
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { server, call };
}

test('periodOf: 연 1회와 반기 구분', () => {
  assert.strictEqual(periodOf({ cycle: 'yearly' }, '2026-03-01'), '2026');
  assert.strictEqual(periodOf({ cycle: 'half' }, '2026-06-30'), '2026-H1');
  assert.strictEqual(periodOf({ cycle: 'half' }, '2026-07-01'), '2026-H2');
});

test('토큰 없이는 API 접근 불가', async () => {
  const { server, call } = await setup();
  try {
    assert.strictEqual((await call('GET', '/api/employees')).status, 401);
    assert.strictEqual((await call('GET', '/api/employees', 'wrong')).status, 401);
  } finally { server.close(); }
});

test('관리자 재지정: 새 토큰 발급, 이전 토큰 무효, 이력 보존', async () => {
  const { server, call } = await setup();
  try {
    const a = (await call('POST', '/api/employees', BOOT, { name: '김개발', dept: '개발팀', jobType: 'dev' })).body;
    const b = (await call('POST', '/api/employees', BOOT, { name: '이운영', dept: '운영팀', jobType: 'office' })).body;

    const first = await call('POST', '/api/designations/training_manager/reassign', BOOT, { employeeId: a.id, reason: '최초 지정' });
    assert.strictEqual(first.status, 201);
    const tokenA = first.body.token;
    assert.strictEqual((await call('GET', '/api/me', tokenA)).body.name, '김개발');

    // 사유 없으면 거부
    assert.strictEqual((await call('POST', '/api/designations/training_manager/reassign', tokenA, { employeeId: b.id })).status, 400);

    const second = await call('POST', '/api/designations/training_manager/reassign', tokenA, { employeeId: b.id, reason: '인사이동' });
    assert.strictEqual(second.status, 201);
    assert.strictEqual((await call('GET', '/api/me', tokenA)).status, 401, '이전 담당자 토큰은 즉시 무효');
    assert.strictEqual((await call('GET', '/api/me', second.body.token)).body.name, '이운영');

    const d = (await call('GET', '/api/designations', second.body.token)).body;
    assert.strictEqual(d.history.length, 2);
    assert.ok(d.history[0].endedAt, '이전 지정은 종료일이 기록됨');
    assert.ok(!('tokenHash' in d.history[0]), '토큰 해시는 노출되지 않음');
    assert.strictEqual(d.current.training_manager.name, '이운영');
  } finally { server.close(); }
});

test('담당자가 퇴사하면 공석으로 표시되고 토큰이 막힘, 비상 토큰으로 재지정', async () => {
  const { server, call } = await setup();
  try {
    const a = (await call('POST', '/api/employees', BOOT, { name: '박담당', jobType: 'office' })).body;
    const b = (await call('POST', '/api/employees', BOOT, { name: '최후임', jobType: 'dev' })).body;
    const tokenA = (await call('POST', '/api/designations/training_manager/reassign', BOOT, { employeeId: a.id, reason: '최초 지정' })).body.token;

    const off = await call('PATCH', `/api/employees/${a.id}`, tokenA, { active: false });
    assert.deepStrictEqual(off.body.needsReassignment, ['training_manager']);
    assert.strictEqual((await call('GET', '/api/me', tokenA)).status, 401);
    assert.ok((await call('GET', '/api/designations', BOOT)).body.vacancies.includes('training_manager'));

    // 퇴사자에게는 지정 불가
    assert.strictEqual((await call('POST', '/api/designations/training_manager/reassign', BOOT, { employeeId: a.id, reason: 'x' })).status, 400);
    const r = await call('POST', '/api/designations/training_manager/reassign', BOOT, { employeeId: b.id, reason: '전임자 퇴사' });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.body.designation.assignedBy, '비상관리(대표)');
  } finally { server.close(); }
});

test('이수 현황: 미이수자 집계, 중복 수료 거부, 대표 포함 여부', async () => {
  const { server, call } = await setup();
  try {
    const ceo = (await call('POST', '/api/employees', BOOT, { name: '대표', jobType: 'office', isExecutive: true, joinedAt: '2020-01-01' })).body;
    const dev = (await call('POST', '/api/employees', BOOT, { name: '개발자', jobType: 'dev', joinedAt: '2020-01-01' })).body;
    const ok = await call('POST', '/api/completions', BOOT, { employeeId: dev.id, courseId: 'sexual-harassment', completedAt: '2026-04-01' });
    assert.strictEqual(ok.status, 201);
    assert.strictEqual((await call('POST', '/api/completions', BOOT, { employeeId: dev.id, courseId: 'sexual-harassment', completedAt: '2026-09-01' })).status, 409);

    const s = (await call('GET', '/api/status?year=2026', BOOT)).body.courses;
    const sh = s.find((c) => c.courseId === 'sexual-harassment');
    assert.strictEqual(sh.targetCount, 2);
    assert.deepStrictEqual(sh.missing.map((m) => m.id), [ceo.id], '성희롱 예방교육은 대표도 대상');
    const pension = s.find((c) => c.courseId === 'retirement-pension');
    assert.strictEqual(pension.targetCount, 1, '퇴직연금 교육은 임원 제외');
    assert.ok(!s.some((c) => c.courseId === 'safety-health'), '산업안전보건교육은 확인 전 비활성');
  } finally { server.close(); }
});
