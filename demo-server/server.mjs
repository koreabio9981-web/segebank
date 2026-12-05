/* 소개뱅크 공유 데모 서버
   - 시안 화면(정적 파일)을 그대로 보여 주고
   - 화면 데이터(주문·승인·출금 등)를 PostgreSQL 에 저장해 접속한 모든 사람이 같은 데이터를 봄
   - 방(room)을 나누면 팀별로 따로 연습 가능:  http://주소:8080/?room=team1
   실제 서비스 코드가 아닙니다. 실제 개발은 기존 소개뱅크 프로젝트(Next.js)에서 진행합니다. */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { sgbMerge, canon } from './merge.mjs';

const PORT = +(process.env.PORT || 8080);
const PUBLIC_DIR = path.resolve(process.env.PUBLIC_DIR || new URL('../demo-site', import.meta.url).pathname);
const KEEP_VERSIONS = +(process.env.KEEP_VERSIONS || 100);
const MAX_BODY = 12 * 1024 * 1024; /* 사진이 들어간 데이터까지 고려해 12MB */
const AUTH = process.env.DEMO_PASSWORD ? 'Basic ' + Buffer.from(`${process.env.DEMO_USER || 'demo'}:${process.env.DEMO_PASSWORD}`).toString('base64') : '';
const ROOM_RE = /^[a-z0-9-]{1,32}$/;

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });

export async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS demo_rooms (
      room text PRIMARY KEY, version int NOT NULL, doc jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS demo_versions (
      room text NOT NULL, version int NOT NULL, doc jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (room, version));
    CREATE TABLE IF NOT EXISTS demo_log (
      id bigserial PRIMARY KEY, room text NOT NULL, version int NOT NULL, who text, changed text[], at timestamptz NOT NULL DEFAULT now());`);
}

/* 접속 중인 화면 수 (메모리, 20초 안에 확인 요청을 보낸 화면) */
const online = new Map();
function touch(room, client) {
  if (!client || !/^[a-z0-9]{6,32}$/.test(client)) return;
  const now = Date.now(); const m = online.get(room) || new Map(); m.set(client, now); online.set(room, m);
  for (const [c, t] of m) if (now - t > 20000) m.delete(c);
}
const onlineCount = room => (online.get(room)?.size) || 0;

async function getState(room) {
  const r = await pool.query('SELECT version, doc FROM demo_rooms WHERE room = $1', [room]);
  return r.rows[0] || { version: 0, doc: null };
}

export async function putState(room, base, doc, who) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const cur = (await c.query('SELECT version, doc FROM demo_rooms WHERE room = $1 FOR UPDATE', [room])).rows[0];
    let merged = doc, conflict = false;
    if (cur && cur.version !== base) {
      conflict = true;
      const b = base > 0 ? (await c.query('SELECT doc FROM demo_versions WHERE room = $1 AND version = $2', [room, base])).rows[0] : null;
      merged = sgbMerge(b ? b.doc : cur.doc, doc, cur.doc); /* 기준본이 지워졌으면 내 변경 우선 */
    }
    const version = (cur?.version || 0) + 1;
    const changed = cur ? Object.keys(merged).filter(k => canon(merged[k]) !== canon(cur.doc[k])) : ['(처음 저장)'];
    if (cur && !changed.length) { await c.query('ROLLBACK'); return { version: cur.version, doc: cur.doc, conflict, unchanged: true }; }
    await c.query(`INSERT INTO demo_rooms (room, version, doc) VALUES ($1, $2, $3)
                   ON CONFLICT (room) DO UPDATE SET version = $2, doc = $3, updated_at = now()`, [room, version, merged]);
    await c.query('INSERT INTO demo_versions (room, version, doc) VALUES ($1, $2, $3)', [room, version, merged]);
    await c.query('DELETE FROM demo_versions WHERE room = $1 AND version <= $2', [room, version - KEEP_VERSIONS]);
    await c.query('INSERT INTO demo_log (room, version, who, changed) VALUES ($1, $2, $3, $4)', [room, version, who, changed]);
    await c.query('COMMIT');
    return { version, doc: merged, conflict };
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}

async function resetRoom(room) {
  await pool.query('DELETE FROM demo_rooms WHERE room = $1', [room]);
  await pool.query('DELETE FROM demo_versions WHERE room = $1', [room]);
  await pool.query("INSERT INTO demo_log (room, version, who, changed) VALUES ($1, 0, 'reset', '{초기화}')", [room]);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.webp': 'image/webp' };
const HIDDEN = new Set(['README.txt', 'Dockerfile', 'docker-compose.yml', 'nginx.conf', '.dockerignore', 'sogaebank_demo_site.zip']);
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' };

function send(res, code, body, headers = {}) {
  const buf = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(code, { ...SEC, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(buf);
}
function readBody(req) {
  return new Promise((ok, bad) => {
    let n = 0; const parts = [];
    req.on('data', d => { n += d.length; if (n > MAX_BODY) { bad(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); } else parts.push(d); });
    req.on('end', () => ok(Buffer.concat(parts).toString('utf8'))); req.on('error', bad);
  });
}
function safeEq(a, b) { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); }

async function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  const file = path.join(PUBLIC_DIR, path.normalize(p));
  if (!file.startsWith(PUBLIC_DIR + path.sep) || HIDDEN.has(path.basename(file)) || p.includes('/.')) return send(res, 404, { error: 'not found' });
  try {
    const data = await fs.readFile(file);
    const ext = path.extname(file).toLowerCase();
    send(res, 200, data, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
  } catch { send(res, 404, { error: 'not found' }); }
}

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/healthz') { await pool.query('SELECT 1'); return send(res, 200, 'ok\n', { 'Content-Type': 'text/plain' }); }
    if (AUTH && !safeEq(req.headers.authorization || '', AUTH)) return send(res, 401, { error: 'login required' }, { 'WWW-Authenticate': 'Basic realm="sogaebank-demo", charset="UTF-8"' });
    if (!url.pathname.startsWith('/api/')) return req.method === 'GET' || req.method === 'HEAD' ? serveStatic(req, res, url) : send(res, 405, { error: 'method' });

    const room = (url.searchParams.get('room') || 'main').toLowerCase();
    if (!ROOM_RE.test(room)) return send(res, 400, { error: '방 이름은 영문 소문자·숫자·- 32자 이내' });
    touch(room, url.searchParams.get('client'));

    if (url.pathname === '/api/state' && req.method === 'GET') {
      const s = await getState(room); return send(res, 200, { sgbServer: true, room, ...s, online: onlineCount(room) });
    }
    if (url.pathname === '/api/version' && req.method === 'GET') {
      const r = await pool.query('SELECT version FROM demo_rooms WHERE room = $1', [room]);
      return send(res, 200, { version: r.rows[0]?.version || 0, online: onlineCount(room) });
    }
    if (url.pathname === '/api/state' && req.method === 'PUT') {
      const body = JSON.parse(await readBody(req));
      if (!Number.isInteger(body.base) || body.base < 0 || typeof body.doc !== 'object' || !body.doc || Array.isArray(body.doc)) return send(res, 400, { error: 'bad body' });
      const who = typeof body.who === 'string' ? body.who.slice(0, 60) : null;
      return send(res, 200, await putState(room, body.base, body.doc, who));
    }
    if (url.pathname === '/api/reset' && req.method === 'POST') { await resetRoom(room); return send(res, 200, { ok: true }); }
    if (url.pathname === '/api/log' && req.method === 'GET') {
      const r = await pool.query('SELECT version, who, changed, at FROM demo_log WHERE room = $1 ORDER BY id DESC LIMIT 50', [room]);
      return send(res, 200, r.rows);
    }
    send(res, 404, { error: 'not found' });
  } catch (e) {
    if (e.code === 413) return send(res, 413, { error: '데이터가 너무 큽니다 (사진 수를 줄여 주세요)' });
    if (e instanceof SyntaxError) return send(res, 400, { error: 'bad json' });
    console.error(e); send(res, 500, { error: 'server error' });
  }
});

if (import.meta.url === `file://${process.argv[1]}`) {
  for (let i = 1; ; i++) { /* DB 가 늦게 뜨는 경우 기다림 */
    try { await migrate(); break; } catch (e) { if (i >= 30) throw e; console.log('DB 대기 중…', e.code || e.message); await new Promise(r => setTimeout(r, 2000)); }
  }
  server.listen(PORT, () => console.log(`소개뱅크 공유 데모: http://localhost:${PORT}  (정적 파일: ${PUBLIC_DIR}${AUTH ? ', 비밀번호 사용' : ''})`));
  const stop = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
