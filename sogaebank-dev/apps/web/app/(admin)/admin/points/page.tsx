import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote, Select, Stats, Table, cx, num, won } from '@/ui/kit';
import { ConfirmBox, Meter, SmallButton, ax } from '@/ui/admin/AdminKit';
import { pointKpi, pointLog, refunds } from '@/mock/admin';

export const metadata: Metadata = { title: '포인트 관리' };

const pct = (a: number, b: number) => Math.round((a / b) * 1000) / 10;

export default function PointsPage() {
  const limits = [
    { rule: '분기말 발행잔액 30억 원 미만', now: won(pointKpi.charge), pct: pct(pointKpi.charge, 3_000_000_000) },
    { rule: '연간 총발행액 500억 원 미만', now: won(pointKpi.yearIssued), pct: pct(pointKpi.yearIssued, 50_000_000_000) },
  ];
  return (
    <>
      <SampleNote screen="ADM-15" />
      <PageHead
        title="포인트 관리"
        desc="충전 포인트 발행잔액과 지급·회수 기록을 관리합니다. 회원끼리 포인트를 주고받는 기능은 없습니다."
      />
      <Stats
        items={[
          { label: '충전 포인트 발행잔액', value: won(pointKpi.charge), tone: 'pri' },
          { label: '보너스·적립금 잔액', value: won(pointKpi.bonus) },
          { label: '이번 달 말일 소멸 예정', value: won(pointKpi.expiring), sub: '무료 포인트' },
          { label: '수당 포인트', value: won(pointKpi.earnings), sub: '출금 가능 + 대기 · 쇼핑 포인트와 별도 원장' },
        ]}
      />

      <Card title="선불전자지급수단 등록 면제 기준 대비">
        <Table
          cols={[
            { key: 'rule', label: '기준' },
            { key: 'now', label: '현재', align: 'num' },
            { key: 'pct', label: '비율', align: 'num', render: (r) => `${r.pct}%` },
            { key: 'bar', label: '사용', render: (r) => <Meter pct={r.pct} /> },
          ]}
          rows={limits}
        />
        <p className={cx.muted}>
          가맹점(포인트 사용처) 1개: 소개뱅크 판매 상품만 — <Badge tone="ok">충족</Badge> · 80%에 도달하면 경고합니다. 중개 상품 포인트
          결제는 잠겨 있습니다.
        </p>
      </Card>

      <Card title="포인트 지급 · 회수">
        <FormGrid>
          <Field label="회원 아이디">
            <Input placeholder="예: sg10105" />
          </Field>
          <Field label="포인트 종류">
            <Select options={['적립금', '보너스 포인트']} />
          </Field>
          <Field label="금액 (+ 지급 / − 회수)" help="정수, 1P = 1원">
            <Input inputMode="numeric" placeholder="예: 5000 또는 -3000" />
          </Field>
          <Field label="사유" help="5자 이상, 회원에게 보입니다">
            <Input placeholder="예: 배송 지연 보상" />
          </Field>
        </FormGrid>
        <ConfirmBox title="수동 지급 · 회수" action="저장" danger={false}>
          무료 포인트는 지급한 달 말일에 소멸합니다. 충전 포인트와 수당 포인트는 이 화면에서 바꿀 수 없습니다.
        </ConfirmBox>
        <h3 style={{ fontSize: 15, margin: '6px 0 8px' }}>지급 · 회수 기록</h3>
        <Table
          cols={[
            { key: 'at', label: '일시' },
            { key: 'member', label: '회원' },
            { key: 'kind', label: '종류', render: (r) => <Badge tone={r.kind === '충전' ? 'pri' : 'sub'}>{r.kind}</Badge> },
            {
              key: 'amount',
              label: '금액',
              align: 'num',
              render: (r) => (
                <span className={r.amount < 0 ? ax.neg : undefined}>
                  {r.amount > 0 ? '+' : '−'}
                  {num(Math.abs(r.amount))}P
                </span>
              ),
            },
            { key: 'reason', label: '사유' },
            { key: 'by', label: '처리' },
          ]}
          rows={pointLog.map((l) => ({ ...l }))}
        />
      </Card>

      <Card title="충전 포인트 환불 요청">
        <Table
          cols={[
            { key: 'date', label: '요청일' },
            { key: 'member', label: '회원' },
            { key: 'charged', label: '충전일' },
            { key: 'remain', label: '남은 충전 포인트', align: 'num', render: (r) => `${num(r.remain)}P` },
            { key: 'used', label: '사용 여부', render: (r) => (r.used ? '일부 사용' : <Badge tone="ok">7일 이내 미사용 · 전액</Badge>) },
            { key: 'account', label: '환불 계좌' },
            {
              key: 'act',
              label: '처리',
              render: (r) => (r.account === '-' ? <SmallButton>계좌 요청</SmallButton> : <SmallButton variant="primary">환불</SmallButton>),
            },
          ]}
          rows={refunds.map((r) => ({ ...r }))}
        />
        <Button variant="ghost">환불 규칙 보기</Button>
      </Card>
    </>
  );
}
