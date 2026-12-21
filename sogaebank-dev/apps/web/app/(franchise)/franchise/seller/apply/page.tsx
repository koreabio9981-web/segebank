import type { Metadata } from 'next';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote, Select, Table, type Col, type Tone } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { BtnRow, CheckLine, Help, Notice, Steps, SuffixInput } from '@/ui/franchise/parts';
import { B_APPLY } from '@/mock/franchise';

export const metadata: Metadata = { title: '독립몰 신청·상태' };

type H = (typeof B_APPLY.history)[number];
const tone: Record<string, Tone> = { 승인대기: 'warn', 승인: 'ok', 반려: 'bad', 운영중: 'pri', 정지: 'bad' };
const cols: Col<H>[] = [
  { key: 'at', label: '신청일' },
  { key: 'slug', label: '희망 주소', render: (r) => `${r.slug}.sogaebank.com` },
  { key: 'status', label: '상태', render: (r) => <Badge tone={tone[r.status]}>{r.status}</Badge> },
  { key: 'doneAt', label: '처리일' },
  { key: 'memo', label: '메모' },
];

const STATES: [string, Tone, string][] = [
  ['승인대기', 'warn', '폼 읽기 전용 · "관리자가 확인 중입니다. 보통 1~2 영업일 걸립니다(확인 필요)"'],
  ['승인', 'ok', '[꾸미기로 이동] 강조 · 아직 손님에게 공개되지 않음'],
  ['반려', 'bad', '반려 사유 표시 + [재신청] (이전 값 채움)'],
  ['운영중', 'pri', '주소 링크(새 창) · 꾸미기 계속 가능'],
  ['정지', 'bad', '정지 사유 안내 · 꾸미기 잠김 · 판매자 공지·1:1 문의 안내'],
];

export default function FrSellerApply() {
  return (
    <>
      <SampleNote screen="SEL-20" />
      <PageHead
        title="독립몰 신청·상태"
        desc="내 상품만 모아 파는 독립몰을 신청하고 심사 상태를 확인합니다. 승인되면 꾸미기 후 오픈할 수 있어요."
        actions={<ButtonLink href="/franchise/seller/design">꾸미기로 이동</ButtonLink>}
      />

      <Steps
        items={[
          { label: '1. 신청', state: 'done' },
          { label: '2. 관리자 승인', state: 'done' },
          { label: '3. 꾸미기·오픈', state: 'now', href: '/franchise/seller/design' },
        ]}
      />

      <Notice>
        <p>
          <b>승인되었습니다.</b> 꾸미기에서 색·로고·배너를 정한 뒤 [저장하고 오픈]을 누르면 <b>greenfarm.sogaebank.com</b> 이 공개됩니다.
        </p>
      </Notice>

      <Card
        title={
          <>
            독립몰 신청 <Badge tone="ok">승인</Badge>
          </>
        }
      >
        <FormGrid>
          <Field label="희망 주소" help={<CheckLine ok>사용할 수 있는 주소입니다 (승인 후에는 바꿀 수 없음)</CheckLine>}>
            <SuffixInput id="fr-slug" value={B_APPLY.slug} suffix=".sogaebank.com" readOnly />
          </Field>
          <Field label="독립몰 이름" help="기본값은 판매자 상호입니다">
            <Input defaultValue={B_APPLY.title} readOnly aria-label="독립몰 이름" />
          </Field>
          <Field label="소개 문구" help="손님 화면 머리말 이름 옆에 작게 보입니다 (200자까지)">
            <Input defaultValue={B_APPLY.intro} readOnly aria-label="소개 문구" />
          </Field>
          <Field label="소개뱅크 몰에도 함께 노출">
            <Select options={['노출함 (권장)', '독립몰에만 노출']} disabled aria-label="소개뱅크 몰에도 함께 노출" />
          </Field>
        </FormGrid>
        <Help>
          독립몰 주문 수수료: 몰 직접 유입 8% (소개뱅크 몰 주문은 기존 수수료) · 월 이용료 [ ]원 — 값은 관리자 설정에서 읽어 표시합니다(확정
          전).
        </Help>
        <Help>
          주소 규칙: 영문 소문자·숫자·하이픈 3~20자, 처음·끝 하이픈과 연속 하이픈 불가. admin·www·api·seller 같은 예약어는 쓸 수 없습니다.
        </Help>
      </Card>

      <Card title="신청 상태">
        <Table cols={cols} rows={B_APPLY.history} empty="아직 신청한 독립몰이 없습니다" />
        <BtnRow>
          <ButtonLink href="/franchise/store/b" variant="ghost">
            손님 화면 미리보기
          </ButtonLink>
          <ButtonLink href="/franchise/seller/design">꾸미기로 이동</ButtonLink>
        </BtnRow>
      </Card>

      <Card title="상태별 화면 안내">
        <Table
          cols={[
            { key: 'k', label: '상태', render: (r) => <Badge tone={r.t as Tone}>{r.k as string}</Badge> },
            { key: 'v', label: '이 화면에 보이는 것' },
          ]}
          rows={STATES.map(([k, t, v]) => ({ k, t, v }))}
        />
      </Card>
    </>
  );
}
