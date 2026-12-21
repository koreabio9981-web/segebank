import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Input, PageHead, SampleNote, Stats, Table, Toolbar, num, won } from '@/ui/kit';
import { BonusDisclaimer, Callout, oc } from '@/ui/office/parts';
import { OrgTree } from '@/ui/office/OrgTree';
import { BINARY_SUMMARY, BINARY_TREE, ME } from '@/mock/office';

export const metadata: Metadata = { title: '바이너리 계보도' };

export default function BinaryPage() {
  const { left, right } = BINARY_SUMMARY;
  const weak = Math.min(left, right);
  const strongSide = left >= right ? '좌' : '우';
  return (
    <>
      <SampleNote screen="OFF-07" />
      <PageHead title="바이너리 계보도" desc={`${ME.id} 아래 후원(배치) 조직의 좌·우 실적과 소실적, 이월을 확인합니다.`} />
      <BonusDisclaimer />
      <Stats
        items={[
          { label: '좌 실적', value: `${num(left)} PV`, sub: '미정산 신규 + 이월' },
          { label: '우 실적', value: `${num(right)} PV` },
          {
            label: '예상 매칭 (소실적 × 5%)',
            value: won(Math.floor((weak * 5) / 100)),
            tone: 'pri',
            sub: `이번 달 누적 ${num(BINARY_SUMMARY.monthMatching)} / ${num(BINARY_SUMMARY.monthCap)}원`,
          },
          {
            label: '다음 정산 후 이월',
            value: `${strongSide} ${num(Math.abs(left - right))} PV`,
            sub: '120,000 PV · 2027-01-31 소멸 예정',
          },
        ]}
      />
      <Card>
        <Toolbar>
          <Input placeholder="회원 아이디 찾기" aria-label="회원 아이디 찾기" />
          <Button>찾기</Button>
          <Button variant="ghost">나로 돌아가기</Button>
        </Toolbar>
        <OrgTree
          uid="bin"
          root={BINARY_TREE}
          mode="binary"
          defaultDepth={3}
          legend={
            <>
              <span>좌/우: 배치 위치</span>
              <span>PV: 누적 실적</span>
              <span>점선: 빈 자리</span>
              <span>파란 점: 다음 자동 배치 위치</span>
            </>
          }
        />
        <p className={oc.muted}>후원인을 지정하지 않으면 작은 쪽 실적 라인의 가장 바깥쪽 맨 아래에 자동 배치됩니다(기준서 제4조).</p>
      </Card>
      <Callout tone="info">
        이월 실적은 6개월이 지나거나 수당 자격 없음이 3개월 연속되면 소멸합니다(기준서 제8조). 매칭 수당은 그달 누적 5,000,000원을 넘는
        부분은 지급하지 않으며 실적은 이월됩니다.
      </Callout>
      <Card title="이월 묶음">
        <Table
          rows={BINARY_SUMMARY.carry}
          cols={[
            { key: 'side', label: '쪽' },
            { key: 'month', label: '쌓인 달' },
            { key: 'pv', label: '남은 PV', align: 'num', render: (r) => num(r.pv) },
            { key: 'expire', label: '소멸 예정일' },
          ]}
        />
      </Card>
    </>
  );
}
