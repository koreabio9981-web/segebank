import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, PageHead, Pager, SampleNote, Select, Stats, Table, Toolbar, num } from '@/ui/kit';
import { oc } from '@/ui/office/parts';
import { flattenTeam } from '@/mock/office';

export const metadata: Metadata = { title: '마이팀 정보' };

export default function TeamPage() {
  const team = flattenTeam();
  const rows = team.slice(0, 20);
  return (
    <>
      <SampleNote screen="OFF-09" />
      <PageHead title="마이팀 정보" desc="추천 계보 하위 회원 목록입니다. 이름은 가려서 보여 드립니다." />
      <Stats
        items={[
          { label: '하위 전체', value: `${team.length}명` },
          { label: '이번 달 신규', value: `${team.filter((t) => t.joined.startsWith('2026-12')).length}명`, tone: 'pri' },
          { label: '수당 자격 있는 회원', value: `${team.filter((t) => t.qualified).length}명` },
        ]}
      />
      <Card>
        <Toolbar>
          <Field label="대수">
            <Select options={['전체', '1대', '2대', '3대 이상']} />
          </Field>
          <Field label="직급">
            <Select options={['전체', '판매원', '실버', '골드', '플래티넘', '다이아몬드']} />
          </Field>
          <Field label="상태">
            <Select options={['전체', '정상', '정지']} />
          </Field>
          <Field label="아이디 · 이름">
            <Input placeholder="검색어" />
          </Field>
          <Button>조회</Button>
        </Toolbar>
        <Table
          rows={rows}
          cols={[
            { key: 'id', label: '아이디' },
            { key: 'name', label: '이름' },
            { key: 'depth', label: '대수', align: 'num', render: (r) => `${r.depth}대` },
            { key: 'rank', label: '직급' },
            { key: 'referrer', label: '추천인' },
            { key: 'joined', label: '가입일' },
            { key: 'pv', label: 'PV', align: 'num', render: (r) => num(r.pv) },
            {
              key: 'status',
              label: '상태',
              render: (r) => <Badge tone={r.status === '정지' ? 'bad' : 'ok'}>{r.status}</Badge>,
            },
          ]}
        />
        <Pager page={1} pages={Math.ceil(team.length / 20)} />
        <p className={oc.muted}>개인정보 보호를 위해 엑셀 내려받기는 제공하지 않습니다.</p>
      </Card>
    </>
  );
}
