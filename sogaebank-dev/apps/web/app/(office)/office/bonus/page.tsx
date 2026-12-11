import type { Metadata } from 'next';
import Link from 'next/link';
import { splitDaily } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Badge, Field, Input, PageHead, Pager, SampleNote, Select, Stats, Table, Toolbar, won } from '@/ui/kit';
import { BonusDisclaimer, Callout, oc, Signed } from '@/ui/office/parts';
import { bonusTone } from '@/ui/office/tone';
import { BONUS_ROWS, MONTH_CLOSE } from '@/mock/office';

export const metadata: Metadata = { title: '수당 내역' };

export default function BonusPage() {
  const month = BONUS_ROWS.filter((b) => b.date.startsWith('2026-12') && b.state !== '예상').reduce((a, b) => a + b.amount, 0);
  const { available, reserved } = splitDaily(month);
  return (
    <>
      <SampleNote screen="OFF-03" />
      <PageHead
        title="수당 내역"
        desc="매일 새벽 00:30에 전날 구매 확정분으로 정산됩니다."
        actions={
          <ButtonLink href="/office/daily" variant="ghost">
            일별 정산 보기
          </ButtonLink>
        }
      />
      <BonusDisclaimer />
      <Stats
        items={[
          { label: '이번 달 합계', value: won(month), sub: '12/1 ~ 어제 정산분', tone: 'pri' },
          { label: '출금 가능으로 적립', value: won(available), sub: '합계의 90%' },
          { label: '정산 대기', value: won(reserved), sub: '2027-01-03 월말 확정 후 출금 가능' },
        ]}
      />
      <Card>
        <Toolbar>
          <Field label="시작일">
            <Input type="date" defaultValue="2026-11-01" />
          </Field>
          <Field label="종료일">
            <Input type="date" defaultValue="2026-12-11" />
          </Field>
          <Field label="종류">
            <Select options={['전체 수당', '직추천 수당', '바이너리 매칭', '롤업 수당', '직급 보너스']} />
          </Field>
          <Field label="상태">
            <Select options={['전체', '예상', '적립', '회수']} />
          </Field>
          <Button>조회</Button>
        </Toolbar>
        <Table
          rows={BONUS_ROWS}
          cols={[
            { key: 'date', label: '정산일' },
            { key: 'kind', label: '종류' },
            { key: 'basis', label: '발생 근거' },
            { key: 'amount', label: '금액', align: 'num', render: (r) => <Signed n={r.amount} /> },
            { key: 'confirm', label: '월말 확정', render: (r) => <span className={oc.cellSub}>{r.confirm}</span> },
            { key: 'state', label: '상태', render: (r) => <Badge tone={bonusTone[r.state]}>{r.state}</Badge> },
          ]}
        />
        <Pager page={1} pages={4} />
      </Card>
      <Card title="월말 확정 결과">
        <Table
          rows={MONTH_CLOSE}
          cols={[
            { key: 'month', label: '월' },
            { key: 'rate', label: '그달 지급률', align: 'num' },
            { key: 'factor', label: '조정 계수', align: 'num' },
            { key: 'released', label: '정산 대기 해제', align: 'num', render: (r) => `${r.released.toLocaleString('ko-KR')}P` },
            { key: 'adjust', label: '조정액', align: 'num', render: (r) => won(r.adjust) },
          ]}
        />
      </Card>
      <Callout tone="ok" title="수당 기준서 v1.0 요약">
        직추천 10% · 바이너리 매칭(소실적) 5% · 롤업 1~10대 각 1%(직급별 개방) · 직급 보너스 3%. 매일 새벽 정산되어 90%는 출금 가능, 10%는
        월말 확정 후 출금 가능으로 옮겨집니다. 자세한 내용은 <Link href="/office/rules">수당 기준서 보기</Link>에서 확인하세요.
      </Callout>
    </>
  );
}
