// 연동 공통 도구: 오류, 금액 검사, 가리기(mask), 머리글 읽기
import { ApiError } from '@/lib/errors';
import type { HeaderBag } from './types';

/** 외부 업체 쪽 문제로 생긴 오류. retryable 이면 잠시 뒤 다시 시도해도 됩니다 */
export class IntegrationError extends ApiError {
  constructor(
    status: number,
    code: string,
    message: string,
    public retryable = false,
  ) {
    super(status, code, message);
  }
}

/** 금액은 원 단위 양의 정수여야 합니다 */
export function assertAmount(n: unknown, label = '금액'): asserts n is number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n <= 0)
    throw new ApiError(400, 'INVALID_AMOUNT', `${label}은(는) 1원 이상 정수여야 합니다`);
}

/** 숫자만 남깁니다 (010-1234-5678 → 01012345678) */
export const digits = (s: string) => s.replace(/\D/g, '');

export function assertPhone(phone: string): string {
  const p = digits(phone);
  if (!/^01\d{8,9}$/.test(p)) throw new ApiError(400, 'INVALID_PHONE', '휴대폰 번호를 확인해 주세요');
  return p;
}

/** 머리글 이름은 대소문자를 가리지 않습니다 */
export function readHeader(h: HeaderBag, name: string): string | undefined {
  if (typeof Headers !== 'undefined' && h instanceof Headers) return h.get(name) ?? undefined;
  const want = name.toLowerCase();
  for (const [k, v] of Object.entries(h as Record<string, string | string[] | undefined>))
    if (k.toLowerCase() === want) return Array.isArray(v) ? v[0] : v;
  return undefined;
}

// ───── 가리기: 로그·화면에 전체 번호를 남기지 않습니다 (DEV_DESIGN 15장 3) ─────

/** 010-1234-5678 → 010-****-5678 */
function maskPhone(phone: string): string {
  const p = digits(phone);
  if (p.length < 8) return '****';
  return `${p.slice(0, 3)}-****-${p.slice(-4)}`;
}

/** ('국민', '123-456-7890') → 국민 ***-7890 */
function maskAccount(accountNo: string, bank?: string): string {
  const a = digits(accountNo);
  const tail = a.length > 4 ? `***-${a.slice(-4)}` : '****';
  return bank ? `${bank} ${tail}` : tail;
}

/** 홍길동 → 홍*동, 김철 → 김*, 남궁민수 → 남**수 */
function maskName(name: string): string {
  const c = [...name.trim()];
  if (c.length <= 1) return '*';
  if (c.length === 2) return `${c[0]}*`;
  return `${c[0]}${'*'.repeat(c.length - 2)}${c[c.length - 1]}`;
}

export const mask = { phone: maskPhone, account: maskAccount, name: maskName };
