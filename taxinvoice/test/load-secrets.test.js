'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const script = path.join(__dirname, '..', 'deploy', 'load-secrets.js');

function run(secret) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ls-'));
  const src = path.join(dir, 'secret.json');
  const out = path.join(dir, 'env');
  fs.writeFileSync(src, typeof secret === 'string' ? secret : JSON.stringify(secret));
  const r = spawnSync(process.execPath, [script, 'x', out], {
    env: { ...process.env, AWS_SECRETS_CMD: `cat '${src}'` }, encoding: 'utf8',
  });
  return { code: r.status, out, exists: fs.existsSync(out) };
}

test('특수문자가 bash 에서 글자 그대로 읽힘', () => {
  const v = 'p@ss$w0rd"`id` $HOME';
  const r = run({ DATABASE_URL: v, PORT: '3100' });
  assert.strictEqual(r.code, 0);
  assert.strictEqual(fs.statSync(r.out).mode & 0o777, 0o600);
  const b = spawnSync('bash', ['-c', `set -a; . '${r.out}'; printf %s "$DATABASE_URL"`], { encoding: 'utf8' });
  assert.strictEqual(b.stdout, v);
});

test('잘못된 입력은 거부하고 파일을 만들지 않음', () => {
  for (const s of [
    { 'bad-key': 'x', DATABASE_URL: 'x' },
    { DATABASE_URL: "it's" },
    { DATABASE_URL: 'a\nb' },
    { PORT: '1' },
    'not json',
  ]) {
    const r = run(s);
    assert.strictEqual(r.code, 1, JSON.stringify(s));
    assert.strictEqual(r.exists, false);
  }
});
