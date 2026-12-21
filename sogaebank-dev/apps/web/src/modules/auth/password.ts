// 비밀번호 (AUTH-1): argon2id 저장, 규칙 = 영문 + 숫자 포함 8~64자 (앱 시제품과 같음)
import { hash, verify } from '@node-rs/argon2';

export const hashPassword = (pw: string) => hash(pw); // 기본값이 argon2id
export const verifyPassword = async (stored: string, pw: string) => {
  try {
    return await verify(stored, pw);
  } catch {
    return false;
  }
};

/** 없는 아이디로 로그인할 때도 같은 시간이 걸리게 해서, 아이디 존재 여부를 알 수 없게 합니다 */
let dummy: Promise<string> | null = null;
export const burnTime = async (pw: string) => {
  dummy ??= hashPassword('dummy-password-1');
  await verifyPassword(await dummy, pw);
};

export function passwordProblem(pw: string, loginId?: string | null): string | null {
  if (pw.length < 8 || pw.length > 64) return '비밀번호는 8~64자로 입력해 주세요';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return '영문과 숫자를 함께 넣어 주세요';
  if (loginId && pw.toLowerCase().includes(loginId.toLowerCase())) return '아이디가 들어간 비밀번호는 쓸 수 없어요';
  return null;
}
