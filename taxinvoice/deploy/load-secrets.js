'use strict';
// AWS Secrets Manager 의 JSON 비밀값 → systemd·bash 공용 환경 파일
// 사용: node load-secrets.js <비밀 이름> <출력 파일>
// 시험용으로 AWS_SECRETS_CMD 를 바꿔 끼울 수 있음 (비밀 JSON 을 표준 출력으로 내는 명령)
const { execFileSync } = require('child_process');
const fs = require('fs');

const [secretId, outFile] = process.argv.slice(2);
if (!secretId || !outFile) {
  console.error('사용법: node load-secrets.js <비밀 이름> <출력 파일>');
  process.exit(2);
}

let raw;
if (process.env.AWS_SECRETS_CMD) {
  raw = execFileSync('/bin/sh', ['-c', process.env.AWS_SECRETS_CMD], { encoding: 'utf8' });
} else {
  raw = execFileSync('aws', ['secretsmanager', 'get-secret-value', '--secret-id', secretId,
    '--query', 'SecretString', '--output', 'text'], { encoding: 'utf8' });
}

let data;
try { data = JSON.parse(raw); } catch {
  console.error('비밀값이 JSON 형식이 아닙니다. {"DATABASE_URL":"...", ...} 형태로 저장하세요.');
  process.exit(1);
}

const lines = ['# Secrets Manager 에서 자동 생성 — 직접 고치지 마세요'];
for (const [k, v] of Object.entries(data)) {
  if (!/^[A-Z_][A-Z0-9_]*$/.test(k)) { console.error(`잘못된 키 이름: ${k}`); process.exit(1); }
  const s = String(v);
  // 작은따옴표로 감싸면 bash 와 systemd 모두 글자 그대로 읽음. 그래서 값 안의 ' 와 줄바꿈은 허용하지 않음
  if (/['\r\n]/.test(s)) { console.error(`${k}: 값에 작은따옴표나 줄바꿈을 쓸 수 없습니다.`); process.exit(1); }
  lines.push(`${k}='${s}'`);
}
if (!('DATABASE_URL' in data)) { console.error('DATABASE_URL 이 비밀값에 없습니다.'); process.exit(1); }

const tmp = `${outFile}.tmp`;
fs.writeFileSync(tmp, `${lines.join('\n')}\n`, { mode: 0o600 });
fs.renameSync(tmp, outFile);
console.log(`${outFile} 갱신 (${Object.keys(data).length}개 항목)`);
