// 가입 규칙: 아이디 형식·예약어, 아이디 가림 (화면과 서버가 같이 씀 — DB 를 쓰지 않는 순수 함수만)

/** 아이디: 영문 소문자·숫자 4~20자 (대문자는 화면에서 소문자로 바꿔 보냄) */
export const LOGIN_ID_RE = /^[a-z0-9]{4,20}$/;
export const LOGIN_ID_HINT = '영문 소문자·숫자 4~20자';

/** 사용할 수 없는 아이디 (개인몰 주소 기본값이 되므로 주소 예약어도 포함) */
export const RESERVED_IDS = new Set([
  'admin',
  'administrator',
  'root',
  'www',
  'api',
  'app',
  'seller',
  'sellers',
  'office',
  'mall',
  'shop',
  'help',
  'support',
  'system',
  'sogaebank',
  'segebank',
  'master',
  'manager',
  'staff',
  'test',
  'null',
  'undefined',
]);

export function loginIdProblem(id: string): string | null {
  if (!LOGIN_ID_RE.test(id)) return `${LOGIN_ID_HINT}로 입력하세요`;
  if (RESERVED_IDS.has(id) || id.startsWith('admin') || id.startsWith('sogaebank')) return '사용할 수 없는 아이디입니다';
  return null;
}

/** 아이디 가림: 뒤 2자 (hong01 → hong**), 4자 이하는 앞 2자만 보여 줌 */
export function maskLoginId(id: string): string {
  const keep = Math.max(2, id.length - 2);
  return id.slice(0, keep) + '*'.repeat(Math.max(0, id.length - keep));
}

/** 생년월일 YYYYMMDD 또는 Date → 1990-01-01 */
export function formatBirth(b: string): string {
  const d = b.replace(/\D/g, '');
  return d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : b;
}

/** 아이디 찾기 결과 가림: 앞 2자 + 끝 1자만 보여 줌 (kim001 → ki***1, kim → k*m, ab → a*) */
export function maskFoundId(id: string): string {
  if (id.length <= 2) return id.slice(0, 1) + '*'.repeat(id.length - 1);
  const head = id.length === 3 ? 1 : 2;
  return id.slice(0, head) + '*'.repeat(id.length - head - 1) + id.slice(-1);
}

/**
 * 로그인 후 돌아갈 곳: 같은 사이트 상대 경로만 허용 (열린 리다이렉트 방지)
 * - '/' 로 시작해야 하고 '//' · '/\\' 로 시작하면 안 됨(다른 사이트로 해석됨)
 * - 역슬래시·공백·제어 문자는 어디에도 안 됨: 브라우저가 탭·줄바꿈을 지우거나 역슬래시를 / 로 바꿔 '//evil.com' 이 되는 것을 막음
 * - 마지막으로 URL 로 풀어 보아 같은 출처인지 한 번 더 확인
 */
export function safeReturnUrl(v: string | null | undefined, fallback = '/'): string {
  if (!v || v.length > 512 || !v.startsWith('/') || v.startsWith('//')) return fallback;
  // eslint-disable-next-line no-control-regex -- 제어 문자를 막기 위한 의도적 검사
  if (/[\\\s\u0000-\u001f\u007f]/.test(v)) return fallback;
  try {
    const base = 'http://same.invalid';
    const u = new URL(v, base);
    if (u.origin !== base) return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}
