// 암호화 도구 (DEV_DESIGN 6-1 규칙 6, 15장)
// 로컬·테스트: DATA_KEY(32바이트 base64)로 AES-256-GCM. 운영: AWS KMS 데이터 키로 교체(같은 함수 모양 유지).
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

function dataKey(): Buffer {
  const k = process.env.DATA_KEY;
  if (!k) throw new Error('DATA_KEY 가 설정되지 않았습니다');
  const b = Buffer.from(k, 'base64');
  if (b.length !== 32) throw new Error('DATA_KEY 는 32바이트(base64)여야 합니다');
  return b;
}

/** 결과 형식: [버전 1바이트][IV 12][태그 16][암호문] */
export function encrypt(plain: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', dataKey(), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]);
}

export function decrypt(buf: Buffer): string {
  if (buf[0] !== 1) throw new Error('알 수 없는 암호화 버전');
  const d = createDecipheriv('aes-256-gcm', dataKey(), buf.subarray(1, 13));
  d.setAuthTag(buf.subarray(13, 29));
  return Buffer.concat([d.update(buf.subarray(29)), d.final()]).toString('utf8');
}
