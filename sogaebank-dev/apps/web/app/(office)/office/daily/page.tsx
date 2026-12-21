import type { Metadata } from 'next';
import { splitDaily } from '@sogaebank/bonus-engine';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Bars, Field, PageHead, SampleNote, Select, Stats, Table, Toolbar, num, won } from '@/ui/kit';
import { BonusDisclaimer, Callout, oc, Signed } from '@/ui/office/parts';
import { DAILY_MONTHS, DAILY_ROWS, type DailyRow } from '@/mock/office';

export const metadata: Metadata = { title: '일별 정산' };

const total = (r: DailyRow) => r.direct + r.matching + r.rollup + r.rankBonus;

export default function DailyPage() {
  const sum = DAILY_ROWS.reduce((a, r) => a + total(r), 0);
  const sumBy = (k: 'direct' | 'matching' | 'rollup' | 'rankBonus') => DAILY_ROWS.reduce((a, r) => a + r[k], 0);
  const split = splitDaily(Math.max(0, sum));
  return (
    <>
      <SampleNote screen="OFF-04" />
      <PageHead title="일별 정산" desc="일별 정산 합계 (매일 00:30, 전날 구매 확정분)" />
      <BonusDisclaimer />
      <Stats
        items={[
          { label: '12월 정산 합계', value: won(sum), tone: 'pri', sub: `${DAILY_ROWS.length}일 정산` },
          { label: '출금 가능 (90%)', value: won(split.available) },
          { label: '정산 대기 (10%)', value: won(split.reserved), sub: '2027-01-03 월말 확정' },
        ]}
      />
      <Card>
        <Toolbar>
          <Field label="월 선택">
            <Select options={DAILY_MONTHS} defaultValue="2026-12" />
          </Field>
          <Button>조회</Button>
        </Toolbar>
        <Table
          rows={DAILY_ROWS}
          cols={[
            { key: 'date', label: '정산 대상일' },
            { key: 'direct', label: '직추천', align: 'num', render: (r) => <Signed n={r.direct} unit="" /> },
            { key: 'matching', label: '매칭', align: 'num', render: (r) => num(r.matching) },
            { key: 'rollup', label: '롤업', align: 'num', render: (r) => num(r.rollup) },
            { key: 'rankBonus', label: '직급 보너스', align: 'num', render: (r) => num(r.rankBonus) },
            { key: 'factor', label: '조정 계수', render: () => <span className={oc.cellSub}>월말 확정 전</span> },
            {
              key: 'total',
              label: '합계',
              align: 'num',
              render: (r) => {
                const t = total(r);
                const sp = splitDaily(Math.max(0, t));
                return (
                  <span>
                    <b>{won(t)}</b>
                    <span className={oc.cellSub}>
                      출금 가능 {num(sp.available)} · 대기 {num(sp.reserved)}
                    </span>
                  </span>
                );
              },
            },
          ]}
        />
        <p className={oc.muted}>
          12월 합계 · 직추천 {num(sumBy('direct'))} · 매칭 {num(sumBy('matching'))} · 롤업 {num(sumBy('rollup'))} · 직급 보너스{' '}
          {num(sumBy('rankBonus'))} · <b>{won(sum)}</b>
        </p>
      </Card>
      <Card title="날짜별 합계">
        <Bars data={DAILY_ROWS.map((r) => ({ label: r.date.slice(5), value: Math.max(0, total(r)) }))} format={won} />
      </Card>
      <Card title="종류별 합계 (12월)">
        <Bars
          data={[
            { label: '직추천', value: sumBy('direct') },
            { label: '매칭', value: sumBy('matching') },
            { label: '롤업', value: sumBy('rollup') },
            { label: '직급 보너스', value: sumBy('rankBonus') },
          ]}
          format={won}
          tone="var(--acc)"
        />
      </Card>
      <Callout tone="warn" title="월말 확정 안내">
        그달 지급률이 33% 이하면 다음 달 3일에 정산 대기분이 출금 가능으로 옮겨집니다. 33%를 넘으면 (33% ÷ 지급률)만큼 다시 계산해 정산
        대기분에서 조정합니다.
      </Callout>
    </>
  );
}
