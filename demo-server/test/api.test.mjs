/* DATABASE_URL 이 있을 때만 실행 (예: docker compose 의 db 를 5432 로 열고 실행) */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
const skip = !process.env.DATABASE_URL;
let srv, base, mod;
before(async () => { if (skip) return; mod = await import('../server.mjs'); await mod.migrate(); await new Promise(r => { srv = mod.server.listen(0, r); }); base = `http://127.0.0.1:${srv.address().port}`; await fetch(`${base}/api/reset?room=test-api`, { method: 'POST' }); });
after(async () => { if (skip) return; srv.close(); await mod.pool.end(); });
const put = (b, doc) => fetch(`${base}/api/state?room=test-api`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: b, doc }) }).then(r => r.json());

test('저장 → 동시 저장 병합 → 기록', { skip }, async () => {
  const v1 = await put(0, { a: 1, list: [{ id: 1, s: 'x' }] });
  assert.equal(v1.version, 1);
  const v2 = await put(1, { a: 2, list: [{ id: 1, s: 'x' }] });
  const v3 = await put(1, { a: 1, list: [{ id: 1, s: 'y' }] }); /* v1 기준으로 고친 늦은 저장 */
  assert.equal(v3.conflict, true); assert.equal(v3.doc.a, 2); assert.equal(v3.doc.list[0].s, 'y'); assert.equal(v3.version, v2.version + 1);
  const s = await (await fetch(`${base}/api/state?room=test-api`)).json();
  assert.equal(s.version, 3);
  const log = await (await fetch(`${base}/api/log?room=test-api`)).json();
  assert.equal(log.length, 4);
});
test('잘못된 방 이름·요청 거절, 숨김 파일 차단', { skip }, async () => {
  assert.equal((await fetch(`${base}/api/state?room=../x`)).status, 400);
  assert.equal((await fetch(`${base}/api/state?room=test-api`, { method: 'PUT', body: '{bad' })).status, 400);
  assert.equal((await fetch(`${base}/README.txt`)).status, 404);
  assert.equal((await fetch(`${base}/..%2f..%2fetc/passwd`)).status, 404);
});
