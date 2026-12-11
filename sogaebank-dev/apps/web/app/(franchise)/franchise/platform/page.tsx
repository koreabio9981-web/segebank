import type { Metadata } from 'next';
import { Badge, Input, PageHead, Pager, SampleNote, Select, Stats, Table, Toolbar, won, type Col, type Tone } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Help, TwoLine, frCx as f } from '@/ui/franchise/parts';
import { BILLS, TENANTS, type Tenant } from '@/mock/franchise';

export const metadata: Metadata = { title: '분양 업체 목록' };

const statusTone: Record<Tenant['status'], Tone> = { 운영중: 'ok', 오픈준비: 'warn', 정지: 'bad', 해지: 'sub' };
const mlmTone: Record<Tenant['mlm'], Tone> = { 꺼짐: 'sub', '증빙 대기': 'warn', 켜짐: 'ok' };

const cols: Col<Tenant>[] = [
  { key: 'id', label: '업체 ID' },
  { key: 'name', label: '업체명', render: (r) => <b>{r.name}</b> },
  {
    key: 'kind',
    label: '형태',
    align: 'center',
    render: (r) => <Badge tone={r.kind === 'C' ? 'pri' : 'acc'}>{r.kind === 'C' ? 'C 솔루션' : 'B 독립몰'}</Badge>,
  },
  { key: 'addr', label: '주소', render: (r) => <TwoLine top={r.domain} bottom={r.sub} /> },
  { key: 'plan', label: '요금제', render: (r) => (r.kind === 'B' ? '수수료 8%' : r.plan) },
  { key: 'openedAt', label: '개설일' },
  { key: 'mlm', label: '추천·조직', render: (r) => (r.kind === 'B' ? '-' : <Badge tone={mlmTone[r.mlm]}>{r.mlm}</Badge>) },
  { key: 'status', label: '상태', render: (r) => <Badge tone={statusTone[r.status]}>{r.status}</Badge> },
  {
    key: 'act',
    label: '관리',
    render: (r) =>
      r.status === '해지' ? (
        '-'
      ) : (
        <span className={f.inlineBtns}>
          <ButtonLink href={r.kind === 'C' ? '/franchise/partner' : '/franchise/seller/apply'} variant="ghost" className={f.small}>
            들어가기
          </ButtonLink>
          {r.status === '정지' ? (
            <Button className={f.small}>정지 해제</Button>
          ) : (
            <Button variant="ghost" className={`${f.small} ${f.dangerBtn}`}>
              정지
            </Button>
          )}
        </span>
      ),
  },
];

export default function FrPlatformList() {
  const count = (s: Tenant['status']) => TENANTS.filter((t) => t.status === s).length;
  const billed = BILLS.filter((b) => b.billedAt.startsWith('2026-12')).reduce((a, b) => a + b.amount, 0);
  return (
    <>
      <SampleNote screen="PLT-01" />
      <PageHead
        title="분양 업체 목록"
        desc="C 솔루션 업체와 B 독립몰의 상태를 한곳에서 봅니다. 업체 관리자 화면에 들어가거나 정지·해제할 수 있습니다."
        actions={<ButtonLink href="/franchise/platform/create">+ 분양 사이트 생성</ButtonLink>}
      />
      <Stats
        items={[
          { label: '운영 중', value: `${count('운영중')}곳`, tone: 'pri' },
          { label: '오픈 준비', value: `${count('오픈준비')}곳` },
          { label: '정지', value: `${count('정지')}곳`, tone: 'bad' },
          { label: '이번 달 이용료 청구', value: won(billed), sub: '12월 청구분 (지난 달 미납 제외)' },
        ]}
      />
      <Card>
        <Toolbar>
          <Input type="search" placeholder="업체명·도메인 검색" aria-label="업체명·도메인 검색" />
          <Select options={['전체 형태', 'C 솔루션', 'B 독립몰']} aria-label="형태" />
          <Select options={['전체 상태', '운영중', '오픈준비', '정지', '해지']} aria-label="상태" />
          <Button variant="ghost">검색</Button>
        </Toolbar>
        <Table cols={cols} rows={TENANTS} empty="조건에 맞는 업체가 없습니다" />
        <Pager page={1} pages={1} />
        <Help>
          본사 최고관리자가 업체 데이터를 열면 누가·언제·무엇을 봤는지 기록됩니다. 업체끼리는 데이터가 완전히 분리됩니다(
          <code>tenant_id</code> + 행 단위 보안). B 독립몰은 소개뱅크 사이트(1번) 안의 판매자 몰이라 요금제 대신 주문 수수료로 표시합니다.
        </Help>
      </Card>
    </>
  );
}
