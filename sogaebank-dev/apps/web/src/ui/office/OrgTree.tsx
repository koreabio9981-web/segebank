/* 계보도(추천 · 후원 바이너리) 공통 부품. 서버 컴포넌트, 자바스크립트 없이 CSS 만으로 동작합니다.
   - 단계 선택: 드롭다운 1~20단계 · 전체 (.wrap:has(option:checked) 로 더 깊은 단계 숨김)
   - 보기 전환: 수직 트리(가운데 정렬) / 가로 트리 / 목록(들여쓰기, <details> 접기·펼치기)
   - 트리는 영역 안에서만 스크롤, 페이지 전체는 넘치지 않음
   사용: <OrgTree uid="ref" root={노드} mode="referral" />  (uid 는 한 화면 안에서 겹치지 않는 영문 이름) */
import type { ReactNode } from 'react';
import type { OrgNode } from '@/mock/office';
import { num } from '@/ui/kit';
import { CenterTree } from '@/ui/tree/CenterTree';
import s from './orgTree.module.css';

const MAX_DEPTH = 20;
const DEPTHS = Array.from({ length: MAX_DEPTH }, (_, i) => i + 1);

const rankTone: Record<string, string | undefined> = {
  실버: s.rSilver,
  골드: s.rGold,
  플래티넘: s.rPlat,
  다이아몬드: s.rDia,
};

function countByDepth(root: OrgNode) {
  const counts: number[] = [];
  const walk = (n: OrgNode, d: number) => {
    for (const c of n.children ?? []) {
      if (!c.vacant) counts[d] = (counts[d] ?? 0) + 1;
      walk(c, d + 1);
    }
  };
  walk(root, 1);
  return counts;
}

function descendants(n: OrgNode): number {
  return (n.children ?? []).reduce((a, c) => a + (c.vacant ? 0 : 1 + descendants(c)), 0);
}

/** 바이너리: 회원마다 좌·우 2자리를 채워 보여 줌 (없는 자리는 빈자리 칸) */
function kidsOf(n: OrgNode, mode: 'referral' | 'binary'): OrgNode[] {
  const kids = n.children ?? [];
  if (mode !== 'binary' || n.vacant) return kids;
  const slot = (side: '좌' | '우', i: number) =>
    kids.find((c) => c.side === side) ?? kids[i] ?? { id: '', name: '', rank: '판매원' as const, pv: 0, side, vacant: true };
  return [slot('좌', 0), slot('우', 1)];
}

function NodeCard({ n, depth, mode }: { n: OrgNode; depth: number; mode: 'referral' | 'binary' }) {
  if (n.vacant) {
    return (
      <div className={`${s.node} ${s.vacant}`} data-vacant>
        <span className={s.depth}>{depth}단계</span>
        <b>{n.side ? `${n.side} · ` : ''}빈 자리</b>
        {n.next ? <small className={s.nextDot}>다음 자동 배치 위치</small> : <small>비어 있음</small>}
      </div>
    );
  }
  const isRoot = depth === 0;
  return (
    <div className={`${s.node} ${isRoot ? s.root : ''} ${n.suspended ? s.suspended : ''}`} data-root={isRoot ? '' : undefined}>
      <span className={s.depth}>{isRoot ? '기준' : `${depth}단계`}</span>
      <b>
        {mode === 'binary' && n.side ? <span className={s.side}>{n.side}</span> : null}
        {n.name}
      </b>
      <small>{n.id}</small>
      <span className={s.meta}>
        <span className={`${s.rank} ${rankTone[n.rank] ?? ''}`}>{n.rank}</span>
        {n.suspended ? <span className={s.stop}>정지</span> : null}
      </span>
      <small className={s.pv}>
        {mode === 'referral' && n.qualified !== undefined ? (
          <i className={n.qualified ? s.qOk : s.qNo} title={n.qualified ? '수당 자격 있음' : '수당 자격 없음'} />
        ) : null}
        {num(n.pv)} PV
      </small>
    </div>
  );
}

function TreeLevel({ nodes, depth, mode }: { nodes: OrgNode[]; depth: number; mode: 'referral' | 'binary' }) {
  return (
    <ul data-depth={depth}>
      {nodes.map((c, i) => (
        <li key={c.id || `v${depth}-${i}`}>
          <NodeCard n={c} depth={depth} mode={mode} />
          {kidsOf(c, mode).length ? <TreeLevel nodes={kidsOf(c, mode)} depth={depth + 1} mode={mode} /> : null}
        </li>
      ))}
    </ul>
  );
}

function ListRow({ n, depth, mode }: { n: OrgNode; depth: number; mode: 'referral' | 'binary' }) {
  const label = n.vacant ? (
    <span className={s.rowLine}>
      <span className={s.depth}>{depth}단계</span>
      <span className={s.sub}>
        {n.side} · 빈 자리{n.next ? ' (다음 자동 배치 위치)' : ''}
      </span>
    </span>
  ) : (
    <span className={s.rowLine}>
      <span className={s.depth}>{depth === 0 ? '기준' : `${depth}단계`}</span>
      {mode === 'binary' && n.side ? <span className={s.side}>{n.side}</span> : null}
      <b>{n.name}</b>
      <span className={s.sub}>{n.id}</span>
      <span className={`${s.rank} ${rankTone[n.rank] ?? ''}`}>{n.rank}</span>
      {n.suspended ? <span className={s.stop}>정지</span> : null}
      <span className={s.rowPv}>{num(n.pv)} PV</span>
    </span>
  );
  const kids = kidsOf(n, mode);
  if (!kids.length)
    return (
      <div className={`${s.row} ${n.vacant ? s.rowVacant : ''}`} data-vacant={n.vacant ? '' : undefined}>
        {label}
      </div>
    );
  return (
    <details open className={s.det}>
      <summary>
        {label}
        <span className={s.kids}>하위 {descendants(n)}명</span>
      </summary>
      <div className={s.listKids} data-depth={depth + 1}>
        {kids.map((c, i) => (
          <ListRow key={c.id || `v${depth}-${i}`} n={c} depth={depth + 1} mode={mode} />
        ))}
      </div>
    </details>
  );
}

export function OrgTree({
  uid,
  root,
  mode,
  defaultDepth = 3,
  legend,
  listOnly = false,
}: {
  uid: string;
  root: OrgNode;
  mode: 'referral' | 'binary';
  /** 1~20, 0 = 전체 */
  defaultDepth?: number;
  legend?: ReactNode;
  /** 트리 그림 없이 목록만 (추천 목록 화면) */
  listOnly?: boolean;
}) {
  const counts = countByDepth(root);
  const total = counts.reduce((a, b) => a + (b ?? 0), 0);
  return (
    <div className={s.wrap}>
      <CenterTree />
      {listOnly ? null : (
        <>
          <input type="radio" name={`${uid}-view`} id={`${uid}-vv`} className={`${s.sr} ${s.vv}`} defaultChecked />
          <input type="radio" name={`${uid}-view`} id={`${uid}-vh`} className={`${s.sr} ${s.vh}`} />
          <input type="radio" name={`${uid}-view`} id={`${uid}-vl`} className={`${s.sr} ${s.vl}`} />
        </>
      )}

      {mode === 'binary' ? (
        <>
          <input type="radio" name={`${uid}-slot`} id={`${uid}-ss`} className={`${s.sr} ${s.slotShow}`} defaultChecked />
          <input type="radio" name={`${uid}-slot`} id={`${uid}-sh`} className={`${s.sr} ${s.slotHide}`} />
        </>
      ) : null}

      <div className={s.controls}>
        <label className={s.depthBox} htmlFor={`${uid}-depth`}>
          단계
          <select id={`${uid}-depth`} className={s.depthSel} defaultValue={defaultDepth === 0 ? 'all' : String(defaultDepth)}>
            {DEPTHS.map((d) => (
              <option key={d} value={String(d)}>
                {d}단계까지
              </option>
            ))}
            <option value="all">전체</option>
          </select>
        </label>
        {listOnly ? null : (
          <div className={s.seg} role="group" aria-label="보기 방식">
            <label htmlFor={`${uid}-vv`} className={s.lvv}>
              수직 트리
            </label>
            <label htmlFor={`${uid}-vh`} className={s.lvh}>
              가로 트리
            </label>
            <label htmlFor={`${uid}-vl`} className={s.lvl}>
              목록
            </label>
          </div>
        )}
        {mode === 'binary' ? (
          <div className={s.seg} role="group" aria-label="빈자리 칸">
            <label htmlFor={`${uid}-ss`} className={s.lss}>
              빈자리 보기
            </label>
            <label htmlFor={`${uid}-sh`} className={s.lsh}>
              빈자리 숨기기
            </label>
          </div>
        ) : null}
      </div>

      <ul className={s.summary} aria-label="단계별 인원 수">
        {Array.from({ length: Math.max(0, counts.length - 1) }, (_, i) => i + 1).map((d) => (
          <li key={d} data-sum={d}>
            {d}단계 <b>{num(counts[d] ?? 0)}명</b>
          </li>
        ))}
        <li className={s.sumTotal}>
          전체 <b>{num(total)}명</b>
        </li>
      </ul>
      {legend ? <div className={s.legend}>{legend}</div> : null}

      <div className={s.body}>
        {listOnly ? null : (
          <div className={`${s.scroll} ${s.treeView}`} data-center tabIndex={0} aria-label="계보도 (영역 안에서 스크롤)">
            <div className={`${s.tree} ${mode === 'binary' ? s.bin : ''}`}>
              <ul>
                <li>
                  <NodeCard n={root} depth={0} mode={mode} />
                  {kidsOf(root, mode).length ? <TreeLevel nodes={kidsOf(root, mode)} depth={1} mode={mode} /> : null}
                </li>
              </ul>
            </div>
          </div>
        )}
        <div className={`${s.scroll} ${s.listView}`}>
          <ListRow n={root} depth={0} mode={mode} />
        </div>
      </div>
    </div>
  );
}
