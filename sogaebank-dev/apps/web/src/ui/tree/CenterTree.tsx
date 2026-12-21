'use client';
/* 계보도 스크롤 상자 안에서 기준 회원(나) 칸이 가운데 오도록 맞춥니다.
   - 처음 열 때, 단계·보기 방식을 바꿀 때(change) 실행
   - 수직 트리: 가로 가운데 / 가로 트리: 세로 가운데 (반대 방향은 0 아래로 못 가므로 자연히 맨 위·맨 왼쪽)
   사용: 계보도 묶음 안에 <CenterTree /> 를 넣고, 스크롤 상자에 data-center, 기준 칸에 data-root */
import { useEffect, useRef } from 'react';

export function centerTrees(scope: ParentNode) {
  scope.querySelectorAll<HTMLElement>('[data-center]').forEach((box) => {
    const root = box.querySelector<HTMLElement>('[data-root]');
    if (!root || !box.offsetParent) return;
    const b = box.getBoundingClientRect();
    const r = root.getBoundingClientRect();
    box.scrollLeft += r.left + r.width / 2 - (b.left + b.width / 2);
    box.scrollTop += r.top + r.height / 2 - (b.top + b.height / 2);
  });
}

export function CenterTree() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const wrap = ref.current?.parentElement;
    if (!wrap) return;
    const run = () => requestAnimationFrame(() => centerTrees(wrap));
    run();
    wrap.addEventListener('change', run);
    return () => wrap.removeEventListener('change', run);
  }, []);
  return <span ref={ref} hidden />;
}
