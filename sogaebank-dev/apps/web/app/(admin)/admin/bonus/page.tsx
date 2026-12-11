import type { Metadata } from 'next';
import { splitDaily, withholding } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, KV, PageHead, SampleNote, Select, Stats, Table, Tabs, Toolbar, cx, num, won } from '@/ui/kit';
import { ConfirmBox, Notice, Split, Steps, ax } from '@/ui/admin/AdminKit';
import { bonusRows, dailyRuns, monthClose, type RunStatus } from '@/mock/admin';

export const metadata: Metadata = { title: '수당 정산 (일간·월말)' };

const runTone: Record<RunStatus, 'warn' | 'pri' | 'ok'> = { '마감 대기': 'warn', '검토 중': 'pri', '확정 완료': 'ok' };

export default function AdminBonusPage() {
  const run = dailyRuns[0]!;
  const rows = bonusRows.map((r) => {
    const total = r.direct + r.matching + r.rollup + r.rankBonus;
    const { available, reserved } = splitDaily(total);
    return { ...r, total, available, reserved, tax: withholding(available) };
  });
  const sum = rows.reduce(
    (a, r) => ({ total: a.total + r.total, available: a.available + r.available, reserved: a.reserved + r.reserved, tax: a.tax + r.tax }),
    { total: 0, available: 0, reserved: 0, tax: 0 },
  );
  const runSplit = splitDaily(run.total);
  const monthRate = (monthClose.bonusTotal / monthClose.netSales) * 100;

  return (
    <>
      <SampleNote screen="ADM-10" />
      <PageHead
        title="수당 정산 (일간·월말)"
        desc="매일 00:30 전날 구매 확정분을 자동 계산합니다. 운영자가 검토한 뒤 확정하면 회원 지갑에 90% 출금 가능 · 10% 정산 대기로 적립됩니다."
      />

      <Stats
        items={[
          { label: `일간 정산 (${run.date.slice(5)}분)`, value: won(run.total), sub: `대상 ${num(run.members)}명`, tone: 'pri' },
          { label: '이번 달 누적 지급률', value: `${monthRate.toFixed(1)}%`, sub: '33% 넘으면 월말 조정' },
          { label: '정산 대기(10%) 합계', value: won(monthClose.reservedTotal), sub: '전체 판매원 적립분' },
          { label: '연간 누적 지급률', value: `${monthClose.yearRate}% / 한도 35%`, sub: '33% 이상 경고' },
        ]}
      />

      <Card title="일간 정산 (매일 00:30 자동 · 기준서 v1.0)">
        <Steps items={['일간 마감 (자동 계산)', '운영자 검토', '확정 · 지갑 적립']} current={1} />
        <Toolbar>
          <Field label="정산분">
            <Select options={dailyRuns.map((d) => `${d.date} 정산분`)} defaultValue={`${run.date} 정산분`} />
          </Field>
          <Field label="&nbsp;">
            <Button variant="ghost">재계산 비교</Button>
          </Field>
        </Toolbar>
        {run.anomalies ? (
          <Notice tone="warn" title={`이상치 ${run.anomalies}건 — 확정 전에 확인하세요`}>
            sg10418 정*우: 하루 수당이 직전 30일 평균의 6.2배입니다. 주문·반품 내역을 확인한 뒤 확정하거나 해당 회원만 보류할 수 있습니다.
          </Notice>
        ) : (
          <Notice tone="ok" title="이상치 없음" />
        )}
        <KV
          items={[
            ['대상 PV', `${num(run.pv)} PV`],
            ['수당 합계', won(run.total)],
            ['대상 판매원', `${num(run.members)}명 (자격 없음 41명 · 매칭 상한 도달 2명)`],
            ['회수 (반품)', won(18_400)],
          ]}
        />
        <div style={{ height: 12 }} />
        <Split
          items={[
            { label: '출금 가능으로 적립 (90%)', value: won(runSplit.available), sub: '회원이 바로 출금 신청할 수 있는 금액' },
            { label: '정산 대기로 적립 (10%)', value: won(runSplit.reserved), sub: '월말 지급률 확인 후 다음 달 3일 해제' },
          ]}
        />
        <p className={cx.muted}>원천징수 3.3%(소득세 3% + 지방소득세 0.3%)는 적립할 때가 아니라 출금 이체할 때 뗍니다(기준서 제12조②).</p>
        <ConfirmBox title={`${run.date} 정산분을 확정합니다`} action="일간 정산 확정" totp>
          {num(run.members)}명에게 {won(run.total)}을 적립합니다(출금 가능 {won(runSplit.available)} · 정산 대기 {won(runSplit.reserved)}).
          확정 후에는 다시 계산할 수 없고, 고칠 일이 생기면 다음 정산분에서 조정합니다.
        </ConfirmBox>
      </Card>

      <Card title={`회원별 수당 (${run.date} 정산분)`}>
        <Toolbar>
          <Input placeholder="아이디 검색" aria-label="아이디 검색" />
          <Button variant="ghost">검색</Button>
          <Button variant="ghost">엑셀 내려받기</Button>
        </Toolbar>
        <Table
          cols={[
            {
              key: 'id',
              label: '판매원',
              render: (r) => (
                <>
                  {r.name} <span className={cx.muted}>{r.id}</span>
                  {r.anomaly ? (
                    <>
                      {' '}
                      <Badge tone="warn">이상치</Badge>
                    </>
                  ) : null}
                </>
              ),
            },
            { key: 'rank', label: '직급', render: (r) => <span className={cx.nowrap}>{r.rank}</span> },
            { key: 'direct', label: '직추천 10%', align: 'num', render: (r) => num(r.direct) },
            { key: 'matching', label: '매칭 5%', align: 'num', render: (r) => num(r.matching) },
            { key: 'rollup', label: '롤업 1%', align: 'num', render: (r) => num(r.rollup) },
            { key: 'rankBonus', label: '직급 보너스', align: 'num', render: (r) => num(r.rankBonus) },
            { key: 'total', label: '합계', align: 'num', render: (r) => <b>{won(r.total)}</b> },
            { key: 'available', label: '출금 가능 90%', align: 'num', render: (r) => won(r.available) },
            { key: 'reserved', label: '정산 대기 10%', align: 'num', render: (r) => won(r.reserved) },
            { key: 'tax', label: '출금 시 원천징수(예상)', align: 'num', render: (r) => won(r.tax) },
            {
              key: 'qualified',
              label: '자격',
              render: (r) => (r.qualified ? <Badge tone="ok">있음</Badge> : <Badge>없음</Badge>),
            },
          ]}
          rows={rows}
        />
        <p className={cx.muted}>
          표의 합계 {won(sum.total)} · 출금 가능 {won(sum.available)} · 정산 대기 {won(sum.reserved)} · 원천징수 예상 {won(sum.tax)} (상위{' '}
          {rows.length}명). 끝전은 정산 대기를 버림하고 나머지를 출금 가능으로 둡니다.
        </p>
      </Card>

      <Card title="최근 일간 정산">
        <Table
          cols={[
            { key: 'date', label: '정산분' },
            { key: 'pv', label: '대상 PV', align: 'num', render: (r) => num(r.pv) },
            { key: 'total', label: '수당 합계', align: 'num', render: (r) => won(r.total) },
            { key: 'members', label: '대상', align: 'num', render: (r) => `${num(r.members)}명` },
            {
              key: 'anomalies',
              label: '이상치',
              align: 'num',
              render: (r) => (r.anomalies ? <span className={ax.neg}>{r.anomalies}건</span> : '0'),
            },
            { key: 'status', label: '상태', render: (r) => <Badge tone={runTone[r.status]}>{r.status}</Badge> },
            { key: 'by', label: '확정자', render: (r) => r.confirmedBy ?? '-' },
          ]}
          rows={dailyRuns.map((d) => ({ ...d }))}
        />
      </Card>

      <Card title="월말 확정 (매월 1일 계산 → 3일 반영)">
        <Tabs items={[{ label: '2026-12 (진행 중)' }, { label: '2026-11 (반영 완료)' }, { label: '2026-10' }]} active="2026-12 (진행 중)" />
        <Steps items={['그달 지급률 계산', '검토', '정산 대기 해제 / 조정']} current={0} />
        <p className={cx.muted}>33% 이하면 정산 대기 전액 해제 · 33%를 넘으면 (33% ÷ 지급률)로 다시 계산해 정산 대기분에서 먼저 뺍니다.</p>
        <KV
          items={[
            ['12월 순매출 (12/10까지)', won(monthClose.netSales)],
            ['12월 수당 합계', won(monthClose.bonusTotal)],
            ['예상 지급률', `${monthRate.toFixed(1)}% (기준 33%)`],
            ['조정 계수', '1.0000 (조정 없음)'],
            ['해제 예정액', won(monthClose.reservedTotal)],
            ['다음 달 차감 예정', won(0)],
          ]}
        />
        <div style={{ height: 12 }} />
        <ConfirmBox title="12월 월말 확정 예약" action="12월 확정 예약" totp danger={false}>
          2027-01-01에 12월 지급률을 다시 계산하고, 33% 이하이면 01-03에 정산 대기 {won(monthClose.reservedTotal)}(예상)을 출금 가능으로
          옮깁니다. 검토가 끝난 뒤 최고관리자만 예약할 수 있습니다.
        </ConfirmBox>
      </Card>
    </>
  );
}
