import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { Badge, Cols, PageHead, SampleNote, Stats, Table, num } from '@/ui/kit';
import { BonusDisclaimer, Callout, oc, Progress } from '@/ui/office/parts';
import { ME, QUAL, RANK_HISTORY, RANKS } from '@/mock/office';

export const metadata: Metadata = { title: '내 직급 · 수당 자격' };

export default function RankPage() {
  const idx = RANKS.findIndex((r) => r.rank === ME.rank);
  const next = RANKS[idx + 1];
  const cur = RANKS[idx] ?? RANKS[0]!;
  const rolling = QUAL.selfPv + QUAL.shopPv;
  const ok = rolling >= QUAL.need;
  const rankPct = next ? ((ME.cumWeakPv - cur.cumWeakPv) / (next.cumWeakPv - cur.cumWeakPv)) * 100 : 100;
  return (
    <>
      <SampleNote screen="OFF-05" />
      <PageHead
        title="내 직급 · 수당 자격"
        desc="직급은 매월 1일 전월 말 누적 소실적 PV로 정하며 내려가지 않습니다."
        actions={
          <ButtonLink href="/office/rules" variant="ghost">
            기준서 보기
          </ButtonLink>
        }
      />
      <BonusDisclaimer />
      <Stats
        items={[
          { label: '현재 직급', value: ME.rank, sub: `${ME.rankJudgedAt} 판정`, tone: 'acc' },
          { label: '누적 소실적 PV', value: num(ME.cumWeakPv) },
          {
            label: next ? `다음 직급(${next.rank})까지` : '다음 직급',
            value: next ? `${num(next.cumWeakPv - ME.cumWeakPv)} PV` : '최고 직급입니다',
          },
        ]}
      />
      <Cols>
        <Card title={<>오늘 기준 수당 자격 {ok ? <Badge tone="ok">수당 자격 있음</Badge> : <Badge tone="sub">수당 자격 없음</Badge>}</>}>
          <p className={oc.muted} style={{ marginTop: 0 }}>
            직전 30일 본인 구매 + 개인몰 소비자 회원 구매 PV ≥ {num(QUAL.need)}
          </p>
          <Progress value={(rolling / QUAL.need) * 100} label="수당 자격 진행도" done={ok} />
          <p style={{ fontSize: 14, margin: '6px 0 10px' }}>
            본인 구매 {num(QUAL.selfPv)} PV + 개인몰 소비자 회원 구매 {num(QUAL.shopPv)} PV ={' '}
            <b>
              {num(rolling)} / {num(QUAL.need)} PV
            </b>
          </p>
          {ok ? null : (
            <>
              <p style={{ fontSize: 14, margin: '0 0 12px' }}>
                {num(QUAL.need - rolling)} PV가 더 쌓이면 그날 정산부터 수당을 받을 수 있습니다.
              </p>
              <Callout tone="warn">
                자격이 없는 날에 정산되는 수당은 받을 수 없습니다(기준서 제5조). 수당 자격이 없는 상태가 3개월 연속되면 바이너리 이월 실적이
                소멸합니다(제8조 ③). 구매는 필요한 상품이 있을 때만 이용하세요.
              </Callout>
            </>
          )}
        </Card>
        <Card title={next ? `다음 직급 진행도 · ${cur.rank} → ${next.rank}` : '직급 진행도'}>
          <Progress value={rankPct} label="다음 직급 진행도" />
          <p style={{ fontSize: 14, margin: '6px 0 12px' }}>
            {num(ME.cumWeakPv)} / {next ? num(next.cumWeakPv) : '-'} PV (누적 소실적)
          </p>
          <h3 style={{ fontSize: 14, margin: '0 0 6px' }}>앞으로 7일간 30일 범위에서 빠지는 PV</h3>
          <Table
            rows={QUAL.dropping}
            cols={[
              { key: 'date', label: '날짜' },
              { key: 'pv', label: '빠지는 PV', align: 'num', render: (r) => (r.pv ? `− ${num(r.pv)}` : '-') },
            ]}
          />
        </Card>
      </Cols>
      <Card title="직급 기준 (기준서 제6조, 직급은 내려가지 않음)">
        <Table
          rows={RANKS.map((r) => ({ ...r, me: r.rank === ME.rank }))}
          cols={[
            {
              key: 'rank',
              label: '직급',
              render: (r) => (r.me ? <Badge tone="pri">{r.rank} · 내 직급</Badge> : r.rank),
            },
            { key: 'cumWeakPv', label: '누적 소실적 PV', align: 'num', render: (r) => num(r.cumWeakPv) },
            { key: 'rollup', label: '롤업 개방', align: 'num', render: (r) => `${r.rollup}대` },
            { key: 'share', label: '보너스 지분', align: 'num' },
          ]}
        />
      </Card>
      <Card title="직급 이력">
        <Table
          rows={RANK_HISTORY}
          cols={[
            { key: 'month', label: '월' },
            { key: 'rank', label: '직급' },
            { key: 'cumWeakPv', label: '누적 소실적 PV', align: 'num', render: (r) => num(r.cumWeakPv) },
            { key: 'qualified', label: '그달 자격' },
          ]}
        />
      </Card>
    </>
  );
}
