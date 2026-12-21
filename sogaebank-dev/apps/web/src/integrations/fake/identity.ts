// 가짜 휴대폰 본인확인: 인증번호는 항상 123456, CI·DI 는 이름+번호로 정해집니다 (같은 사람 = 같은 CI)
import { ApiError } from '@/lib/errors';
import { sha256 } from '@/lib/crypto';
import { assertPhone } from '../common';
import type { IdentityResult, IdentityStartInput, IdentityVerifier } from '../types';

export const FAKE_IDENTITY_CODE = '123456';
const TTL_MS = 3 * 60_000; // 인증번호 유효 3분
const MAX_TRIES = 5;

interface Pending {
  name: string;
  phone: string;
  birth: string;
  expiresAt: Date;
  tries: number;
}

/** YYYYMMDD 가 실제 날짜인지 */
function validBirth(b: string) {
  if (!/^\d{8}$/.test(b)) return false;
  const y = +b.slice(0, 4),
    m = +b.slice(4, 6),
    d = +b.slice(6, 8);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d && y >= 1900;
}

/** 만 19세 이상 (한국 기준 날짜) */
export function isAdultOn(birth: string, now: Date): boolean {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const y = kst.getUTCFullYear(),
    md = (kst.getUTCMonth() + 1) * 100 + kst.getUTCDate();
  const by = +birth.slice(0, 4),
    bmd = +birth.slice(4, 8);
  const age = y - by - (md < bmd ? 1 : 0);
  return age >= 19;
}

/** 같은 이름+번호면 언제나 같은 CI(88자, base64) · DI(64자, hex) */
export function fakeCiDi(name: string, phone: string) {
  const key = `${name.trim()}|${phone}`;
  const ci = Buffer.concat([Buffer.from(sha256(`fake-ci-1|${key}`), 'hex'), Buffer.from(sha256(`fake-ci-2|${key}`), 'hex')]).toString(
    'base64',
  );
  const di = sha256(`fake-di|${key}`);
  return { ci, di };
}

export class FakeIdentityVerifier implements IdentityVerifier {
  private pending = new Map<string, Pending>();
  private seq = 0;

  constructor(private now: () => Date = () => new Date()) {}

  reset() {
    this.pending.clear();
    this.seq = 0;
  }

  async start({ name, phone, birth }: IdentityStartInput) {
    if (!name?.trim()) throw new ApiError(400, 'INVALID_NAME', '이름을 입력해 주세요');
    const p = assertPhone(phone);
    if (!validBirth(birth)) throw new ApiError(400, 'INVALID_BIRTH', '생년월일 8자리를 확인해 주세요');
    const requestId = `fake_idv_${String(++this.seq).padStart(6, '0')}`;
    const expiresAt = new Date(this.now().getTime() + TTL_MS);
    this.pending.set(requestId, { name: name.trim(), phone: p, birth, expiresAt, tries: 0 });
    return { requestId, expiresAt };
  }

  async result(requestId: string, code: string): Promise<IdentityResult> {
    const r = this.pending.get(requestId);
    if (!r) throw new ApiError(404, 'IDENTITY_REQUEST_NOT_FOUND', '인증 요청을 찾을 수 없습니다. 다시 시도해 주세요');
    if (this.now() > r.expiresAt) {
      this.pending.delete(requestId);
      throw new ApiError(410, 'IDENTITY_EXPIRED', '인증 시간이 지났습니다. 다시 시도해 주세요');
    }
    if (code !== FAKE_IDENTITY_CODE) {
      if (++r.tries >= MAX_TRIES) this.pending.delete(requestId);
      throw new ApiError(400, 'IDENTITY_CODE_MISMATCH', '인증번호가 맞지 않습니다');
    }
    this.pending.delete(requestId); // 한 번 쓴 요청은 다시 못 씁니다
    const { ci, di } = fakeCiDi(r.name, r.phone);
    return { ci, di, name: r.name, phone: r.phone, birth: r.birth, isAdult: isAdultOn(r.birth, this.now()) };
  }
}
