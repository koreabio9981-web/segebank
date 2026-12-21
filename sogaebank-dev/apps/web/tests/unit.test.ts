import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from '@/lib/crypto';
import { base32Encode, totpAt, verifyTotp } from '@/lib/totp';
import { passwordProblem } from '@/modules/auth/password';

describe('TOTP (RFC 6238 시험값)', () => {
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it('59초 → 287082', () => expect(totpAt(secret, 59_000)).toBe('287082'));
  it('1111111109초 → 081804', () => expect(totpAt(secret, 1_111_111_109_000)).toBe('081804'));
  it('앞뒤 30초까지 허용, 그 밖은 거부', () => {
    const now = 1_700_000_000_000;
    expect(verifyTotp(secret, totpAt(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotp(secret, totpAt(secret, now - 90_000), now)).toBe(false);
    expect(verifyTotp(secret, 'abcdef', now)).toBe(false);
  });
});

describe('암호화', () => {
  it('되돌리기', () => expect(decrypt(encrypt('900101-1234567'))).toBe('900101-1234567'));
  it('같은 값도 매번 다른 암호문', () => expect(encrypt('a').equals(encrypt('a'))).toBe(false));
  it('변조하면 실패', () => {
    const b = encrypt('계좌');
    b[b.length - 1]! ^= 1;
    expect(() => decrypt(b)).toThrow();
  });
});

describe('비밀번호 규칙', () => {
  it.each([
    ['short1', '8~64자'],
    ['onlyletters', '영문과 숫자'],
    ['12345678', '영문과 숫자'],
    ['kim01abc99', '아이디'],
  ])('%s 거부', (pw, msg) => expect(passwordProblem(pw, 'kim01')).toContain(msg));
  it('정상', () => expect(passwordProblem('Sogae2026ok', 'kim01')).toBeNull());
});
