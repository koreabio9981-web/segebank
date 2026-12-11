import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { Badge, Cols, PageHead, SampleNote, Table, cx, num, won } from '@/ui/kit';
import { KpiLinks, Notice, TextLink, TodoList, VBars } from '@/ui/admin/AdminKit';
import { SALE_MODE_LABEL, TODAY, dashKpi, modeShare, risks, sales7d, sellerApplies, todos } from '@/mock/admin';

export const metadata: Metadata = { title: '관리자 대시보드' };

const man = (v: number) => `${num(Math.round(v / 10_000))}만`;

export default function AdminDashboard() {
  const weekTotal = sales7d.reduce((a, d) => a + d.value, 0);
  const shareTotal = modeShare.reduce((a, m) => a + m.amount, 0);
  return (
    <>
      <SampleNote screen="ADM-01" />
      <PageHead
        title="관리자 대시보드"
        desc={`${TODAY} 기준 · 오늘 처리할 일과 운영 위험 신호를 모아 봅니다.`}
        actions={<ButtonLink href="/admin/withdrawals">출금 승인하러 가기</ButtonLink>}
      />

      <KpiLinks
        items={[
          { label: '오늘 매출', value: won(dashKpi.todaySales), sub: '결제 완료 · 취소 제외', href: '/admin/orders', tone: 'pri' },
          { label: '오늘 주문', value: `${num(dashKpi.todayOrders)}건`, sub: '발주 전 11건', href: '/admin/orders' },
          { label: '신규 회원', value: `${num(dashKpi.newMembers)}명`, sub: '오늘 00:00 이후', href: '/admin/members' },
          {
            label: '출금 대기',
            value: `${num(dashKpi.withdrawPending)}건`,
            sub: won(dashKpi.withdrawPendingAmount),
            href: '/admin/withdrawals',
            tone: dashKpi.withdrawPending ? 'bad' : undefined,
          },
          {
            label: '입점 승인 대기',
            value: `${num(dashKpi.sellerPending)}건`,
            sub: '가장 오래된 12/07',
            href: '/admin/seller-approve',
            tone: dashKpi.sellerPending ? 'bad' : undefined,
          },
          { label: '답변 대기 문의', value: `${num(dashKpi.qnaOpen)}건`, sub: '지연 1건', href: '/admin/qna' },
        ]}
      />

      {risks.length ? (
        <Notice tone="warn" title={`확인할 위험 신호 ${risks.length}건`}>
          {risks.map((r, i) => (
            <span key={r.label}>
              {i ? ' · ' : ''}
              <Link href={r.href} className={cx.muted} style={{ color: 'inherit' }}>
                <b>{r.label}</b>: {r.detail}
              </Link>
            </span>
          ))}
        </Notice>
      ) : (
        <Notice tone="ok" title="확인할 위험 신호가 없습니다" />
      )}

      <Cols>
        <Card title={`최근 7일 매출 · 합계 ${won(weekTotal)}`}>
          <VBars data={sales7d} format={man} label="최근 7일 일별 매출 (만 원)" />
          <p className={cx.muted}>단위: 만 원 · 오늘(12/11)은 지금까지 집계분입니다.</p>
        </Card>
        <Card title="처리할 일">
          <TodoList items={todos} />
        </Card>
      </Cols>

      <Cols>
        <Card title={`판매자 승인 대기 (${sellerApplies.length})`}>
          <Table
            cols={[
              { key: 'date', label: '신청일' },
              { key: 'name', label: '상호' },
              { key: 'category', label: '카테고리' },
              {
                key: 'act',
                label: '처리',
                render: () => <TextLink href="/admin/seller-approve">심사하기</TextLink>,
              },
            ]}
            rows={sellerApplies.map((a) => ({ ...a }))}
            empty="대기 중인 신청이 없습니다"
          />
        </Card>
        <Card title="판매 방식별 매출 비중 (이번 달)">
          <Table
            cols={[
              {
                key: 'mode',
                label: '판매 방식',
                render: (r) => <Badge tone={r.mode === 'MARKET' ? 'sub' : 'pri'}>{SALE_MODE_LABEL[r.mode]}</Badge>,
              },
              { key: 'amount', label: '매출', align: 'num', render: (r) => won(r.amount) },
              { key: 'pct', label: '비중', align: 'num', render: (r) => `${((r.amount / shareTotal) * 100).toFixed(1)}%` },
            ]}
            rows={modeShare.map((m) => ({ ...m }))}
          />
          <p className={cx.muted}>중개 상품은 PV·수당이 없습니다.</p>
        </Card>
      </Cols>
    </>
  );
}
