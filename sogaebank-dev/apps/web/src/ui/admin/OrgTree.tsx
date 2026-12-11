// 계보도 (추천 / 후원 바이너리). 스크립트 없이 CSS 만으로 동작합니다.
// - 보기 종류·단계·보는 형태는 같은 name 의 라디오 + 버튼 모양 label 로 고르고,
//   단계는 드롭다운(1~20단계 · 전체). 단계 숨김·트리 연결선은 오피스 계보도와 같은 공통 규칙(@/ui/tree/orgTreeBase.module.css)을 씁니다.
//   보는 형태: 수직 트리(가운데 정렬) / 가로 트리 / 목록
// - 정적 HTML 로 찍어 내도 그대로 동작합니다. 오피스(/office/tree, /office/binary)에서도 쓸 수 있게 데이터만 받습니다.
import type { ReactNode } from 'react';
import { CenterTree } from '@/ui/tree/CenterTree';
import { DepthOptions } from '@/ui/tree/DepthOptions';
import t from '@/ui/tree/orgTreeBase.module.css';
import s from './orgtree.module.css';

export type OrgRank = '판매원' | '실버' | '골드' | '플래티넘' | '다이아몬드';
export interface OrgNode {
  id: string;
  name: string;
  rank: OrgRank;
  pv: number;
  status: string;
  children: OrgNode[];
}
export interface OrgBinNode {
  id: string;
  name: string;
  rank: OrgRank;
  pv: number;
  status: string;
  left: OrgBinNode | null;
  right: OrgBinNode | null;
}

const RANK_KEY: Record<OrgRank, string> = { 판매원: 'r0', 실버: 'r1', 골드: 'r2', 플래티넘: 'r3', 다이아몬드: 'r4' };
const n = (v: number) => v.toLocaleString('ko-KR');

/* ───── 집계 ───── */
function countRef(node: OrgNode, depth = 0, acc: number[] = []): number[] {
  acc[depth] = (acc[depth] ?? 0) + 1;
  node.children.forEach((c) => countRef(c, depth + 1, acc));
  return acc;
}
function sizeRef(node: OrgNode): number {
  return node.children.reduce((a, c) => a + 1 + sizeRef(c), 0);
}
function countBin(node: OrgBinNode | null, depth = 0, acc: number[] = []): number[] {
  if (!node) return acc;
  acc[depth] = (acc[depth] ?? 0) + 1;
  countBin(node.left, depth + 1, acc);
  countBin(node.right, depth + 1, acc);
  return acc;
}
function teamBin(node: OrgBinNode | null): { count: number; pv: number } {
  if (!node) return { count: 0, pv: 0 };
  const l = teamBin(node.left);
  const r = teamBin(node.right);
  return { count: 1 + l.count + r.count, pv: node.pv + l.pv + r.pv };
}

/* ───── 노드 칸 ───── */
function NodeCard({
  depth,
  id,
  name,
  rank,
  pv,
  status,
  hidden,
  side,
}: {
  depth: number;
  id: string;
  name: string;
  rank: OrgRank;
  pv: number;
  status: string;
  hidden: number;
  side?: '좌' | '우';
}) {
  const off = status !== '정상';
  return (
    <div className={`${s.node} ${s[RANK_KEY[rank]] ?? ''} ${off ? s.off : ''}`} data-root={depth === 0 ? '' : undefined}>
      <span className={s.lv}>
        {depth === 0 ? '기준' : `${depth}단계`}
        {side ? ` · ${side}` : ''}
      </span>
      <b className={s.nm}>{name}</b>
      <span className={s.id}>{id}</span>
      <span className={s.meta}>
        <em>{rank}</em>
        <span>PV {n(pv)}</span>
      </span>
      {off ? <span className={s.st}>{status}</span> : null}
      {hidden > 0 ? (
        <span className={s.more} data-more={depth + 1}>
          아래 {hidden}명
        </span>
      ) : null}
    </div>
  );
}

function EmptySlot({ side }: { side: '좌' | '우' }) {
  return (
    <div className={`${s.node} ${s.empty}`} data-vacant>
      <span className={s.lv}>{side}</span>
      <span>빈 자리</span>
    </div>
  );
}

/* ───── 추천 계보: 그림(조직도) ───── */
function RefChart({ node, depth }: { node: OrgNode; depth: number }) {
  return (
    <li>
      <NodeCard depth={depth} {...node} hidden={sizeRef(node)} />
      {node.children.length ? (
        <ul data-depth={depth + 1}>
          {node.children.map((c) => (
            <RefChart key={c.id} node={c} depth={depth + 1} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
/* ───── 추천 계보: 목록(들여쓰기) ───── */
function RefList({ node, depth }: { node: OrgNode; depth: number }) {
  const card = <NodeCard depth={depth} {...node} hidden={sizeRef(node)} />;
  return (
    <li>
      {node.children.length ? (
        <details open>
          <summary>{card}</summary>
          <ul data-depth={depth + 1}>
            {node.children.map((c) => (
              <RefList key={c.id} node={c} depth={depth + 1} />
            ))}
          </ul>
        </details>
      ) : (
        <div className={s.leaf}>{card}</div>
      )}
    </li>
  );
}

/* ───── 바이너리: 그림 ───── */
function BinChart({ node, depth, side }: { node: OrgBinNode | null; depth: number; side?: '좌' | '우' }) {
  if (!node) return <li>{side ? <EmptySlot side={side} /> : null}</li>;
  const below = teamBin(node).count - 1;
  return (
    <li>
      <NodeCard depth={depth} {...node} hidden={below} side={side} />
      {/* 바이너리: 회원마다 좌·우 2자리 (없는 자리는 빈자리 칸) */}
      <ul data-depth={depth + 1}>
        <BinChart node={node.left} depth={depth + 1} side="좌" />
        <BinChart node={node.right} depth={depth + 1} side="우" />
      </ul>
    </li>
  );
}
function BinList({ node, depth, side }: { node: OrgBinNode | null; depth: number; side?: '좌' | '우' }) {
  if (!node)
    return (
      <li>
        <div className={s.leaf}>{side ? <EmptySlot side={side} /> : null}</div>
      </li>
    );
  const card = <NodeCard depth={depth} {...node} hidden={teamBin(node).count - 1} side={side} />;
  if (!node.left && !node.right)
    return (
      <li>
        <div className={s.leaf}>{card}</div>
      </li>
    );
  return (
    <li>
      <details open>
        <summary>{card}</summary>
        <ul data-depth={depth + 1}>
          <BinList node={node.left} depth={depth + 1} side="좌" />
          <BinList node={node.right} depth={depth + 1} side="우" />
        </ul>
      </details>
    </li>
  );
}

function DepthSummary({ counts, extra }: { counts: number[]; extra?: ReactNode }) {
  const total = counts.slice(1).reduce((a, b) => a + b, 0);
  return (
    <ol className={s.sum} aria-label="단계별 인원">
      {counts.slice(1).map((c, i) => (
        <li key={i} data-sum={i + 1}>
          <span>{i + 1}단계</span>
          <b>{c}명</b>
        </li>
      ))}
      <li className={s.sumTotal}>
        <span>전체 하위</span>
        <b>{total}명</b>
      </li>
      {extra}
    </ol>
  );
}

function Radio({
  uid,
  name,
  value,
  label,
  attr,
  checked,
  cls,
}: {
  uid: string;
  name: string;
  value: string;
  label: string;
  attr: string;
  checked?: boolean;
  /** 입력칸에 더 붙일 class (공통 규칙의 .vert / .hor) */
  cls?: string;
}) {
  const id = `${uid}-${name}-${value}`;
  return (
    <>
      <input
        type="radio"
        className={cls ? `${s.sr} ${cls}` : s.sr}
        name={`${uid}-${name}`}
        id={id}
        defaultChecked={checked}
        {...{ [attr]: value }}
      />
      <label htmlFor={id} className={s.opt}>
        {label}
      </label>
    </>
  );
}

export function OrgTree({
  uid = 'org',
  refRoot,
  binRoot,
  defaultView = 'ref',
  defaultDepth = 3,
  views = ['ref', 'bin'],
}: {
  uid?: string;
  refRoot?: OrgNode;
  binRoot?: OrgBinNode;
  defaultView?: 'ref' | 'bin';
  /** 1~20 */
  defaultDepth?: number;
  views?: ('ref' | 'bin')[];
}) {
  const refCounts = refRoot ? countRef(refRoot) : [];
  const binCounts = binRoot ? countBin(binRoot) : [];
  const L = binRoot ? teamBin(binRoot.left) : { count: 0, pv: 0 };
  const R = binRoot ? teamBin(binRoot.right) : { count: 0, pv: 0 };
  const small = Math.min(L.pv, R.pv);
  return (
    <div className={`${s.wrap} ${t.scope}`}>
      <CenterTree />
      <div className={s.controls}>
        {views.length > 1 ? (
          <fieldset className={s.group}>
            <legend>보기 종류</legend>
            <div className={s.opts}>
              <Radio uid={uid} name="view" value="bin" label="바이너리 계보도" attr="data-view" checked={defaultView === 'bin'} />
              <Radio uid={uid} name="view" value="ref" label="추천 관계도" attr="data-view" checked={defaultView === 'ref'} />
            </div>
          </fieldset>
        ) : (
          <input type="radio" hidden readOnly checked data-view={views[0]} name={`${uid}-view`} />
        )}
        <div className={s.group}>
          <label className={s.groupLabel} htmlFor={`${uid}-depth`}>
            단계
          </label>
          <div className={s.depthBox}>
            <select id={`${uid}-depth`} className={t.depthSel} defaultValue={String(defaultDepth)}>
              <DepthOptions />
            </select>
          </div>
        </div>
        {binRoot ? (
          <fieldset className={`${s.group} ${s.slotGroup}`}>
            <legend>빈자리 칸</legend>
            <div className={s.opts}>
              <Radio uid={uid} name="slot" value="show" label="보기" attr="data-slot" checked />
              <Radio uid={uid} name="slot" value="hide" label="숨기기" attr="data-slot" />
            </div>
          </fieldset>
        ) : null}
        <fieldset className={`${s.group} ${s.layoutGroup}`}>
          <legend>보는 형태</legend>
          <div className={s.opts}>
            <Radio uid={uid} name="layout" value="chart" label="수직 트리" attr="data-layout" cls={t.vert} checked />
            <Radio uid={uid} name="layout" value="hchart" label="가로 트리" attr="data-layout" cls={t.hor} />
            <Radio uid={uid} name="layout" value="list" label="목록" attr="data-layout" />
          </div>
        </fieldset>
      </div>

      {refRoot ? (
        <section data-pane="ref" aria-label="추천 관계도">
          <DepthSummary counts={refCounts} />
          <div className={s.chart} data-center tabIndex={0} aria-label="추천 관계도 그림 (영역 안에서 스크롤)">
            <ul className={`${s.tree} ${t.tree}`}>
              <RefChart node={refRoot} depth={0} />
            </ul>
          </div>
          <ul className={s.list}>
            <RefList node={refRoot} depth={0} />
          </ul>
        </section>
      ) : null}

      {binRoot ? (
        <section data-pane="bin" aria-label="후원 바이너리 조직">
          <DepthSummary
            counts={binCounts}
            extra={
              <>
                <li className={s.sumTeam}>
                  <span>왼쪽 팀</span>
                  <b>
                    {L.count}명 · {n(L.pv)} PV
                  </b>
                </li>
                <li className={s.sumTeam}>
                  <span>오른쪽 팀</span>
                  <b>
                    {R.count}명 · {n(R.pv)} PV
                  </b>
                </li>
                <li className={s.sumTeam}>
                  <span>소실적 · 큰 쪽 이월</span>
                  <b>
                    {n(small)} · {n(Math.max(L.pv, R.pv) - small)} PV
                  </b>
                </li>
              </>
            }
          />
          <div className={s.chart} data-center tabIndex={0} aria-label="후원 바이너리 그림 (영역 안에서 스크롤)">
            <ul className={`${s.tree} ${t.tree}`}>
              <BinChart node={binRoot} depth={0} />
            </ul>
          </div>
          <ul className={s.list}>
            <BinList node={binRoot} depth={0} />
          </ul>
        </section>
      ) : null}
    </div>
  );
}
