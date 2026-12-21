// 화면에서 API 부르기: { data } / { error: { code, message } } 형식을 한 모양으로 돌려줌
export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string; message: string };

export async function call<T = any>(url: string, body?: unknown, method?: string): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const j = await res.json().catch(() => null);
    if (res.ok && j && 'data' in j) return { ok: true, data: j.data as T };
    return { ok: false, status: res.status, code: j?.error?.code ?? 'NETWORK', message: j?.error?.message ?? '잠시 후 다시 시도해 주세요' };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK', message: '인터넷 연결을 확인해 주세요' };
  }
}
