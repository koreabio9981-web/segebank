import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Badge, Input, PageHead, SampleNote, Table, Toolbar, num } from '@/ui/kit';
import { oc } from '@/ui/office/parts';
import { OrgTree } from '@/ui/office/OrgTree';
import { flattenTeam, ME, RANKS, REFERRAL_TREE } from '@/mock/office';

export const metadata: Metadata = { title: '추천 관계도' };

export default function TreePage() {
  const team = flattenTeam();
  const open = RANKS.find((r) => r.rank === ME.rank)?.rollup ?? 3;
  const byDepth = [1, 2, 3, 4, 5].map((d) => {
    const rows = team.filter((t) => t.depth === d);
    return { depth: d, count: rows.length, pv: rows.reduce((a, r) => a + r.pv, 0), open: d <= open };
  });
  return (
    <>
      <SampleNote screen="OFF-08" />
      <PageHead
        title="추천 관계도"
        desc={`내가 추천한 회원과 그 아래 추천 관계 (${ME.id} 기준) · 하위 회원 이름은 가려서 보여 드립니다.`}
        actions={
          <>
            <ButtonLink href="/office/binary">바이너리 계보도</ButtonLink>
            <ButtonLink href="/office/team" variant="ghost">
              마이팀 목록
            </ButtonLink>
          </>
        }
      />
      <Card>
        <Toolbar>
          <Input placeholder="회원 아이디 찾기" aria-label="회원 아이디 찾기" />
          <Button>찾기</Button>
          <Button variant="ghost">나로 돌아가기</Button>
        </Toolbar>
        <OrgTree
          uid="ref"
          root={REFERRAL_TREE}
          mode="referral"
          defaultDepth={3}
          legend={
            <>
              <span>● 초록 점: 수당 자격 있음 / ○ 회색 점: 자격 없음</span>
              <span>PV: 직전 30일</span>
              <span>빨간 테두리: 정지 회원</span>
              <span>
                {ME.rank} 롤업 개방 {open}대
              </span>
            </>
          }
        />
        <p className={oc.muted}>
          단계에서 보여 줄 깊이(1~20단계 · 전체)를 고르고, 수직 트리 · 가로 트리 · 목록 중 편한 보기로 보세요. 넓은 트리는 상자 안에서 밀어
          볼 수 있습니다. 하위 회원 수는 정보 표시일 뿐 수당과 관계없습니다(기준서 제3조 ④).
        </p>
      </Card>
      <Card title="대수별 합계">
        <Table
          rows={byDepth}
          cols={[
            { key: 'depth', label: '대', render: (r) => `${r.depth}대` },
            { key: 'count', label: '인원', align: 'num', render: (r) => `${r.count}명` },
            { key: 'pv', label: '직전 30일 PV', align: 'num', render: (r) => num(r.pv) },
            {
              key: 'open',
              label: '롤업',
              render: (r) => (r.open ? <Badge tone="pri">개방</Badge> : <Badge>미개방</Badge>),
            },
          ]}
        />
      </Card>
    </>
  );
}
