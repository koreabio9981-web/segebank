/* 3-way 병합: 같은 데이터를 여러 사람이 동시에 고쳤을 때 서로의 변경을 살림.
   base = 내가 고치기 시작한 시점, mine = 내가 고친 것, theirs = 그사이 서버에 저장된 것.
   - 한쪽만 바뀐 곳은 바뀐 쪽을 따름
   - 둘 다 바뀐 객체는 칸(key)별로 다시 병합
   - id·no 가 있는 목록은 항목별로 병합 (추가·수정·삭제를 각각 살림)
   - 그 밖에 둘 다 바뀐 값은 내 것(mine)을 따름
   ※ mockup/assets/common.js 의 sgbMerge 와 같은 코드입니다. 한쪽을 고치면 다른 쪽도 고치세요. */
/* 칸 순서와 무관한 JSON 문자열 (PostgreSQL jsonb 는 칸 순서를 바꿔 저장하므로) */
export const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, q) => (o[q] = x[q], o), {}) : x);

export function sgbMerge(base, mine, theirs) {
  const S = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, q) => (o[q] = x[q], o), {}) : x); /* 칸 순서와 무관하게 비교 */
  const eq = (a, b) => a === b || S(a) === S(b);
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const merge = (b, m, t) => {
    if (eq(m, b)) return t;
    if (eq(t, b) || eq(m, t)) return m;
    if (isObj(m) && isObj(t)) {
      const bo = isObj(b) ? b : {}, out = {};
      for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) {
        const v = merge(bo[k], m[k], t[k]);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (Array.isArray(m) && Array.isArray(t)) {
      const ba = Array.isArray(b) ? b : [];
      const all = [...ba, ...m, ...t];
      const key = ['id', 'no'].find(k => all.length && all.every(x => isObj(x) && x[k] != null));
      if (key) {
        const idx = a => new Map(a.map(x => [S(x[key]), x]));
        const B = idx(ba), M = idx(m), T = idx(t);
        const out = [];
        for (const [k, tv] of T) if (!M.has(k) && !B.has(k)) out.push(tv); /* 남이 새로 넣은 항목: 맨 앞(최신순 목록) */
        for (const [k, mv] of M) out.push(B.has(k) || T.has(k) ? merge(B.get(k), mv, T.get(k)) : mv);
        for (const [k, tv] of T) if (!M.has(k) && B.has(k) && !eq(tv, B.get(k))) out.push(tv); /* 내가 지웠지만 남이 고친 항목은 살림 */
        return out.filter(v => v !== undefined);
      }
      const bs = new Set(ba.map(S)), ms = new Set(m.map(S));
      return [...t.filter(x => !bs.has(S(x)) && !ms.has(S(x))), ...m]; /* id 없는 목록: 남이 추가한 항목만 앞에 붙임 */
    }
    return m;
  };
  return merge(base, mine, theirs);
}
