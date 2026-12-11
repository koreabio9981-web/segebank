/* 계보도 단계 드롭다운의 선택지 (1~20단계 · 전체). 회원 오피스·관리자 계보도가 함께 씁니다.
   단계 숨김 규칙은 orgTreeBase.module.css 에 있고, 20단계까지 만들어져 있습니다. */
export const MAX_DEPTH = 20;

export function DepthOptions() {
  return (
    <>
      {Array.from({ length: MAX_DEPTH }, (_, i) => i + 1).map((d) => (
        <option key={d} value={String(d)}>
          {d}단계까지
        </option>
      ))}
      <option value="all">전체</option>
    </>
  );
}
