import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, KV, PageHead, SampleNote, Toolbar, cx, num } from '@/ui/kit';
import { Notice } from '@/ui/admin/AdminKit';
import { OrgTree } from '@/ui/admin/OrgTree';
import { binTree, members, refTree } from '@/mock/admin';

export const metadata: Metadata = { title: '계보도' };

export default function AdminTreePage() {
  const base = members[0]!;
  return (
    <>
      <SampleNote screen="ADM-09" />
      <PageHead
        title="계보도"
        desc="기준 회원을 찾아 바이너리(좌·우) 계보도와 추천 관계도를 트리 또는 목록으로 봅니다. 이 화면은 조회만 합니다."
      />

      <Card title="기준 회원">
        <form role="search" action="/admin/tree">
          <Toolbar>
            <Field label="회원 검색">
              <Input name="q" placeholder="아이디 또는 이름 2자 이상" defaultValue={base.id} />
            </Field>
            <Field label="&nbsp;">
              <Button type="submit">찾기</Button>
            </Field>
          </Toolbar>
        </form>
        <KV
          items={[
            ['기준 회원', `${base.name} (${base.id})`],
            [
              '직급',
              <Badge key="r" tone="acc">
                {base.rank}
              </Badge>,
            ],
            [
              '수당 자격',
              base.qualified ? (
                <Badge key="q" tone="ok">
                  있음
                </Badge>
              ) : (
                <Badge key="q">없음</Badge>
              ),
            ],
            ['누적 PV', `${num(base.pv)} PV`],
            ['가입일', base.joined],
          ]}
        />
      </Card>

      <Card title="계보도">
        <OrgTree uid="admtree" refRoot={refTree} binRoot={binTree} defaultView="bin" defaultDepth={3} />
        <p className={cx.muted}>
          칸 위 색 띠는 직급(판매원 · 실버 · 골드 · 플래티넘 · 다이아몬드)이고, 흐린 칸은 정지 회원입니다. 고른 단계보다 아래가 있으면
          &quot;아래 n명&quot;이 표시됩니다.
        </p>
      </Card>

      <Notice title="배치 변경 안내">
        후원(바이너리) 위치 변경은 본인·추천인·후원인 3자 동의와 회사 승인(기준서 제4조②) 절차로만 합니다. 다음 자동 배치 위치는 소실적
        라인의 가장 바깥쪽입니다.
      </Notice>
    </>
  );
}
