import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { Badge, Cols, PageHead, SampleNote, Table, won, num } from '@/ui/kit';
import { Callout, oc, Signed, Tiles } from '@/ui/office/parts';
import { BONUS_ROWS, flattenTeam, ME, MY_SALES, NOTICES, WALLET, WITHDRAWALS } from '@/mock/office';
import { withholding, payoutNet } from '@sogaebank/bonus-engine';
import { orderTone, withdrawTone, bonusTone } from '@/ui/office/tone';

export const metadata: Metadata = { title: '오피스 홈' };

export default function OfficeHome() {
  const monthBonus = BONUS_ROWS.filter((b) => b.date.startsWith('2026-12') && b.state !== '예상').reduce((a, b) => a + b.amount, 0);
  const team = flattenTeam().length;
  return (
    <>
      <SampleNote screen="OFF-01" />
      <PageHead
        title={`${ME.name}님, 안녕하세요`}
        desc={`${ME.rank} · ${ME.id} · 판매원 번호 ${ME.distributorNo} · 2026-12-11 00:30 정산 반영`}
        actions={
          <>
            <ButtonLink href="/office/withdraw">출금 신청</ButtonLink>
            <ButtonLink href="/" variant="ghost">
              쇼핑하기
            </ButtonLink>
          </>
        }
      />
      <div className={oc.hero}>
        <div>
          <small>내 추천 코드</small>
          <b>{ME.id}</b>
          <span className={oc.heroLink}>{ME.referralLink}</span>
        </div>
        <span className={oc.heroBtn}>추천 링크 복사</span>
      </div>
      <Tiles
        items={[
          { href: '/', icon: 'cart', label: '쇼핑하기', value: '쇼핑몰', sub: '필요한 상품이 있을 때', accent: true },
          { href: '/office/sales', icon: 'receipt', label: '총매출', value: won(ME.totalSales) },
          { href: '/office/bonus', icon: 'gift', label: '이번 달 수당', value: won(monthBonus), sub: '12/1~어제 정산분' },
          { href: '/office/wallet', icon: 'wallet', label: '출금 가능 포인트', value: `${num(WALLET.available)}P` },
          { href: '/office/tree', icon: 'network', label: '하위 회원', value: `${team}명`, sub: '추천 계보 기준' },
          {
            href: '/office/rank',
            icon: 'award',
            label: '직급 · 누적 소실적 PV',
            value: ME.rank,
            sub: `${num(ME.cumWeakPv)} PV`,
          },
        ]}
      />
      <Callout tone="info" title={`오늘 새벽 정산 +${num(WALLET.todaySettled.total)}P`}>
        {WALLET.todaySettled.detail} · 90%는 출금 가능, 10%는 월말 확정 후 출금 가능으로 옮겨집니다.
      </Callout>
      <Cols>
        <Card title="최근 매출">
          <Table
            rows={MY_SALES.slice(0, 5)}
            cols={[
              { key: 'date', label: '주문일' },
              { key: 'product', label: '상품' },
              { key: 'amount', label: '금액', align: 'num', render: (r) => won(r.amount) },
              { key: 'status', label: '상태', render: (r) => <Badge tone={orderTone[r.status]}>{r.status}</Badge> },
            ]}
          />
        </Card>
        <Card title="최근 수당">
          <Table
            rows={BONUS_ROWS.slice(0, 5)}
            cols={[
              { key: 'date', label: '정산일' },
              { key: 'kind', label: '종류' },
              { key: 'amount', label: '금액', align: 'num', render: (r) => <Signed n={r.amount} /> },
              { key: 'state', label: '상태', render: (r) => <Badge tone={bonusTone[r.state]}>{r.state}</Badge> },
            ]}
          />
        </Card>
      </Cols>
      <Cols>
        <Card title="출금 내역">
          <Table
            rows={WITHDRAWALS.slice(0, 3)}
            cols={[
              { key: 'date', label: '신청일' },
              { key: 'amount', label: '신청액', align: 'num', render: (r) => won(r.amount) },
              { key: 'tax', label: '원천징수', align: 'num', render: (r) => won(withholding(r.amount)) },
              { key: 'net', label: '실지급', align: 'num', render: (r) => won(payoutNet(r.amount)) },
              { key: 'status', label: '상태', render: (r) => <Badge tone={withdrawTone[r.status]}>{r.status}</Badge> },
            ]}
          />
          <p className={oc.muted}>
            <Link href="/office/withdrawals">전체 보기 →</Link>
          </p>
        </Card>
        <Card title="공지사항">
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
            {NOTICES.slice(0, 4).map((n) => (
              <li key={n.title} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                <Link href="/office/notice">
                  {n.important ? <Badge tone="bad">중요</Badge> : null} {n.title}
                </Link>
                <span className={oc.accMeta}>{n.date}</span>
              </li>
            ))}
          </ul>
        </Card>
      </Cols>
    </>
  );
}
