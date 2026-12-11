/* 몰 화면 표시 도우미 (계산 없음, 글자 모양만) */
export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
export const num = (n: number) => n.toLocaleString('ko-KR');
export const categoryHref = (name: string) => `/category/${encodeURIComponent(name)}`;
export const productHref = (id: number) => `/p/${id}`;
/** 로그인 화면 주소: /login?next=<돌아올 경로(쿼리 포함), 인코딩>. 로그인 화면이 next 로 되돌려 보냄 */
export const loginHref = (pathAndQuery: string) => `/login?next=${encodeURIComponent(pathAndQuery || '/')}`;

/** 주소 쿼리 값 하나 꺼내기 (?a=1&a=2 → '1') */
export const firstParam = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
