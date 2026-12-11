import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, Input, PageHead, SampleNote, Select, Stats, Table, Toolbar, cx, num, won } from '@/ui/kit';
import { SmallButton, Switch, ax } from '@/ui/admin/AdminKit';
import { bannedIntro, reservedWords, sellerShopApply, shopKpi, shopReports, shops } from '@/mock/admin';

export const metadata: Metadata = { title: '분양몰 관리' };

export default function ShopsPage() {
  return (
    <>
      <SampleNote screen="ADM-16" />
      <PageHead title="분양몰 관리" desc="판매원 개인몰과 판매자 독립몰의 주소·상태·신고를 관리합니다." />
      <Stats
        items={[
          { label: '운영 중 개인몰', value: `${num(shopKpi.open)}개`, tone: 'pri' },
          { label: '이번 달 개인몰 매출', value: won(shopKpi.monthSales) },
          { label: '신고 접수', value: `${shopKpi.reports}건`, tone: 'bad' },
          { label: '독립몰 신청', value: `${shopKpi.sellerApply}건` },
        ]}
      />

      <Card title="회원 개인몰 (자동 개설)">
        <Toolbar>
          <Field label="검색">
            <Input placeholder="주소 또는 주인 아이디" />
          </Field>
          <Field label="상태">
            <Select options={['전체', '운영', '정지']} />
          </Field>
          <Field label="정렬">
            <Select options={['이번 달 매출순', '신고순', '개설일순']} />
          </Field>
        </Toolbar>
        <Table
          cols={[
            { key: 'slug', label: '주소', render: (r) => <b>{r.slug}.sogaebank.com</b> },
            { key: 'owner', label: '주인' },
            { key: 'opened', label: '개설일' },
            { key: 'sales', label: '이번 달 매출', align: 'num', render: (r) => won(r.sales) },
            { key: 'reports', label: '신고', align: 'num', render: (r) => (r.reports ? <span className={ax.neg}>{r.reports}</span> : '0') },
            { key: 'status', label: '상태', render: (r) => <Badge tone={r.status === '운영' ? 'ok' : 'bad'}>{r.status}</Badge> },
            {
              key: 'act',
              label: '관리',
              render: (r) =>
                r.status === '운영' ? <SmallButton danger>정지</SmallButton> : <SmallButton variant="primary">해제</SmallButton>,
            },
          ]}
          rows={shops.map((s) => ({ ...s }))}
        />
        <Switch
          label="개인몰 자동 개설"
          code="features.member_shop"
          on={false}
          locked
          lockNote="다단계판매업 등록증 발급 전에는 꺼짐으로 고정됩니다"
        />
      </Card>

      <Card title="신고 목록">
        <Table
          cols={[
            { key: 'date', label: '접수일' },
            { key: 'shop', label: '개인몰' },
            { key: 'content', label: '신고 내용' },
            { key: 'reporter', label: '신고자' },
            { key: 'status', label: '상태', render: (r) => <Badge tone={r.status === '접수' ? 'warn' : 'sub'}>{r.status}</Badge> },
            { key: 'act', label: '', render: (r) => (r.status === '접수' ? <SmallButton>처리</SmallButton> : null) },
          ]}
          rows={shopReports.map((r) => ({ ...r }))}
        />
      </Card>

      <Card title="주소 금칙어">
        <ul className={ax.chips}>
          {reservedWords.map((w) => (
            <li key={w}>
              {w}
              <button type="button" aria-label={`${w} 삭제`}>
                ×
              </button>
            </li>
          ))}
        </ul>
        <Toolbar>
          <Input placeholder="추가할 단어" aria-label="추가할 금칙어" />
          <Button variant="ghost">추가</Button>
        </Toolbar>
        <p className={cx.muted}>소개글 금지 문구: {bannedIntro.join(', ')} — 개인몰 소개글에 들어가면 저장되지 않습니다.</p>
      </Card>

      <Card title="판매자 독립몰 신청">
        <Table
          cols={[
            { key: 'seller', label: '판매자' },
            { key: 'slug', label: '희망 주소', render: (r) => `${r.slug}.sogaebank.com` },
            { key: 'date', label: '신청일' },
            {
              key: 'act',
              label: '처리',
              render: () => (
                <div className={ax.btnRow}>
                  <SmallButton variant="primary">승인</SmallButton>
                  <SmallButton danger>반려</SmallButton>
                </div>
              ),
            },
          ]}
          rows={sellerShopApply.map((r) => ({ ...r }))}
          empty="신청이 없습니다"
        />
      </Card>
    </>
  );
}
