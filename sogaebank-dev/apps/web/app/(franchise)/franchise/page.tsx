import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, PageHead, SampleNote, Table, type Col, type Tone } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { CardGrid, Help } from '@/ui/franchise/parts';
import s from './toc.module.css';

export const metadata: Metadata = { title: '분양 화면 목차' };

type Screen = { id: string; title: string; href: string; who: string; desc: string };
const GROUPS: { label: string; tone: Tone; who: string; items: Screen[] }[] = [
  {
    label: '분양 B · 판매자 독립몰',
    tone: 'acc',
    who: '판매자 · 손님',
    items: [
      {
        id: 'SEL-20',
        title: '독립몰 신청·상태',
        href: '/franchise/seller/apply',
        who: '판매자',
        desc: '희망 주소로 신청하고 심사 단계를 봅니다',
      },
      { id: 'SEL-21', title: '독립몰 꾸미기', href: '/franchise/seller/design', who: '판매자', desc: '색·로고·배너·메뉴, 오른쪽 미리보기' },
      {
        id: 'SF-03',
        title: '독립몰 손님 화면',
        href: '/franchise/store/b',
        who: '손님',
        desc: '판매자 상품만 모은 첫 화면 (브랜드 색 예시)',
      },
    ],
  },
  {
    label: '분양 C · 플랫폼 본사',
    tone: 'pri',
    who: '본사 최고관리자',
    items: [
      {
        id: 'PLT-01',
        title: '분양 업체 목록',
        href: '/franchise/platform',
        who: '본사',
        desc: '업체·형태·요금제·도메인·상태, 들어가기·정지',
      },
      {
        id: 'PLT-04',
        title: '분양 사이트 생성',
        href: '/franchise/platform/create',
        who: '본사',
        desc: '업체 정보 → 형태 → 기능 켜기 → 도메인',
      },
      { id: 'PLT-02', title: '요금제·청구', href: '/franchise/platform/plans', who: '본사', desc: '요금제 3종, 이번 달 청구·미납 처리' },
      {
        id: 'PLT-03',
        title: '도메인·인증서',
        href: '/franchise/platform/domains',
        who: '본사',
        desc: 'DNS 연결 상태, 연결 안내, 인증서 만료일',
      },
    ],
  },
  {
    label: '분양 C · 업체',
    tone: 'ok',
    who: '업체 관리자 · 업체 손님',
    items: [
      {
        id: 'C-01',
        title: '업체 관리자 홈',
        href: '/franchise/partner',
        who: '업체 관리자',
        desc: '오늘 현황, 오픈 전 체크리스트, 본사 접속 기록',
      },
      {
        id: 'C-02',
        title: '업체 설정·PG',
        href: '/franchise/partner/settings',
        who: '업체 관리자',
        desc: '사업자 정보, PG 연동(비밀 키 가림)',
      },
      {
        id: 'C-03',
        title: '업체 몰 손님 화면',
        href: '/franchise/store/c',
        who: '업체 손님',
        desc: '업체 브랜드로 운영되는 쇼핑몰 첫 화면',
      },
    ],
  },
];

type Cmp = { k: string; b: string; c: string };
const CMP: Cmp[] = [
  { k: '사이트 번호', b: '소개뱅크와 같음 (사이트 1번 안의 판매자 몰)', c: '업체마다 새 사이트 (tenant 2번부터)' },
  { k: '회원', b: '소개뱅크 공통 계정', c: '완전히 별도 (업체 + 아이디로 구분)' },
  { k: '상품', b: '그 판매자 상품만 자동 진열', c: '업체가 직접 등록' },
  { k: '주문·결제', b: '소개뱅크 시스템·PG, 배송은 판매자', c: '업체가 처리, 업체 자기 PG 계약' },
  { k: '돈', b: '판매자 정산 (주문 수수료 차감)', c: '소개뱅크는 이용료만 청구' },
  { k: '개설', b: '신청 → 관리자 승인 → 꾸미기 → 오픈', c: '상담 → 계약 → 본사 생성 → 업체 설정 → 본사 점검 → 오픈' },
  { k: '주소', b: '○○.sogaebank.com (자기 도메인은 2단계)', c: '하위 주소 + 자기 도메인 (표준 요금제 이상)' },
];
const cmpCols: Col<Cmp>[] = [
  { key: 'k', label: '항목', render: (r) => <b>{r.k}</b> },
  { key: 'b', label: 'B. 판매자 독립몰' },
  { key: 'c', label: 'C. 솔루션 분양' },
];

export default function FranchiseToc() {
  return (
    <div data-theme="premium" className={s.wrap}>
      <main id="main" className={s.main}>
        <SampleNote screen="분양 B·C 시안 10개 화면" />
        <PageHead
          title="분양 화면 목차"
          desc="판매자 독립몰(B)과 솔루션 분양(C) 시안입니다. 실제 개발에서는 로그인한 사람의 권한(판매자 · 본사 최고관리자 · 업체 관리자)으로 영역을 나눕니다."
        />
        {GROUPS.map((g) => (
          <section key={g.label} className={s.group} aria-labelledby={`g-${g.tone}`}>
            <h2 id={`g-${g.tone}`} className={s.gTitle}>
              {g.label} <Badge tone={g.tone}>{g.who}</Badge>
            </h2>
            <CardGrid min={230}>
              {g.items.map((it) => (
                <Link key={it.id} href={it.href} className={s.item}>
                  <span className={s.id}>{it.id}</span>
                  <b>{it.title}</b>
                  <span className={s.desc}>{it.desc}</span>
                  <span className={s.who}>쓰는 사람: {it.who}</span>
                </Link>
              ))}
            </CardGrid>
          </section>
        ))}
        <Card title="B와 C 차이 요약">
          <Table cols={cmpCols} rows={CMP} />
          <Help>분양 A(회원 개인몰)는 이 목차에 없습니다. 자세한 규칙은 화면 명세 07(분양 B·C)과 분양 기능 설계를 봅니다.</Help>
        </Card>
      </main>
    </div>
  );
}
