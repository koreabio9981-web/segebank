import type { Metadata } from 'next';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote, Select } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { ButtonLink } from '@/ui/Button';
import { BtnRow, CheckLine, Checklist, Help, Notice, Steps, SuffixInput, frCx as f, type StepState } from '@/ui/franchise/parts';
import { FEATURE_LABEL, type FeatureKey } from '@/mock/franchise';

export const metadata: Metadata = { title: '분양 사이트 생성' };

const STEP_LABELS = ['업체 정보', '형태', '기능 켜기', '도메인'];
const BASE = '/franchise/platform/create';

function StepBody({ step }: { step: number }) {
  if (step === 1)
    return (
      <Card title="1. 업체 정보 (계약 완료 업체)">
        <FormGrid>
          <Field label="업체명">
            <Input defaultValue="에이비씨몰" aria-label="업체명" />
          </Field>
          <Field label="사업자등록번호" help="하이픈은 자동으로 넣습니다">
            <Input defaultValue="123-45-67890" inputMode="numeric" aria-label="사업자등록번호" />
          </Field>
          <Field label="업체 관리자 이메일" help="계정 발급·안내 메일을 받는 곳">
            <Input type="email" defaultValue="admin@abcmall.example.com" aria-label="업체 관리자 이메일" />
          </Field>
          <Field label="계약 기간">
            <span className={f.inlineBtns}>
              <Input type="date" defaultValue="2027-01-01" aria-label="계약 시작일" />
              <Input type="date" defaultValue="2027-12-31" aria-label="계약 종료일" />
            </span>
          </Field>
        </FormGrid>
        <Field label="계약서 · 개인정보 처리위탁 계약서" help="PDF 2개 · 업체 데이터는 이 계약에 따라 보관·반환·삭제합니다">
          <ul className={f.list}>
            <li>abcmall_서비스계약서.pdf (예시)</li>
            <li>abcmall_개인정보처리위탁계약서.pdf (예시)</li>
          </ul>
        </Field>
      </Card>
    );
  if (step === 2)
    return (
      <Card title="2. 형태 · 요금제">
        <div className={f.radioRow} role="radiogroup" aria-label="분양 형태">
          <label className={f.radio}>
            <input type="radio" name="kind" defaultChecked />
            <span>
              <b>C. 솔루션 분양</b>
              <small>
                업체마다 새 사이트 번호(tenant). 회원·상품·주문이 완전히 따로이고, 결제는 업체 자기 PG 계약. 소개뱅크는 이용료만 청구합니다.
              </small>
            </span>
          </label>
          <label className={f.radio}>
            <input type="radio" name="kind" disabled />
            <span>
              <b>B. 판매자 독립몰</b>
              <small>소개뱅크 사이트 안의 판매자 몰입니다. 여기서 만들지 않고, 판매자가 신청(SEL-20)하면 관리자가 승인합니다.</small>
            </span>
          </label>
        </div>
        <FormGrid>
          <Field label="요금제" help="요금제에 따라 켤 수 있는 기능이 정해집니다 (요금제·청구 화면)">
            <Select options={['프리미엄', '표준', '기본']} aria-label="요금제" />
          </Field>
        </FormGrid>
      </Card>
    );
  if (step === 3) {
    const on: Record<FeatureKey, boolean> = { mlm: false, seller: true, member_shop: true, points: true };
    return (
      <Card title="3. 기능 켜기 (features)">
        <div className={f.featGrid}>
          {(Object.keys(FEATURE_LABEL) as FeatureKey[]).map((k) => {
            const locked = k === 'mlm';
            return (
              <label key={k} className={f.feat} data-locked={locked ? 'true' : 'false'}>
                <input type="checkbox" defaultChecked={on[k]} disabled={locked} />
                <span>
                  <b>
                    {FEATURE_LABEL[k].label} {locked ? <Badge tone="warn">등록증빙 대기</Badge> : null}
                  </b>
                  <small>{FEATURE_LABEL[k].desc}</small>
                </span>
              </label>
            );
          })}
        </div>
        <Help>
          추천·조직(<code>mlm</code>)은 업체의 다단계판매업 등록·공제조합 증빙을 본사가 확인한 뒤에만 켤 수 있습니다. 꺼져 있으면
          판매원·수당 화면과 API가 모두 막힙니다.
        </Help>
      </Card>
    );
  }
  return (
    <>
      <Card title="4. 도메인">
        <FormGrid>
          <Field label="하위 주소" help={<CheckLine ok>사용할 수 있는 주소입니다</CheckLine>}>
            <SuffixInput id="fr-sub" value="abcmall" suffix=".sogaebank.com" />
          </Field>
          <Field label="자기 도메인 (선택, 표준 이상)" help="생성 후 업체 설정에서도 연결할 수 있습니다">
            <Input defaultValue="abcmall.example.com" aria-label="자기 도메인" />
          </Field>
        </FormGrid>
        <Help>
          자기 도메인은 업체가 DNS에 CNAME을 추가하면 자동 확인 후 보안 인증서가 발급됩니다. 진행 상황은 <b>도메인·인증서</b> 화면에서
          봅니다.
        </Help>
      </Card>
      <Card title="자동으로 준비되는 것">
        <Checklist
          items={[
            { label: '업체 공간(tenant) 생성 · 데이터 분리 (행 단위 보안)', done: true },
            { label: '업체 관리자 계정 발급 (첫 로그인 때 비밀번호 변경 · 2단계 인증)', done: true },
            { label: '기본 카테고리 · 약관 틀 · 개인정보처리방침 틀', done: true },
            { label: '오픈 준비 상태로 시작 — 업체 설정 → 본사 점검 후 오픈', done: true },
          ]}
        />
      </Card>
    </>
  );
}

export default async function FrPlatformCreate({ searchParams }: { searchParams: Promise<{ step?: string }> }) {
  const raw = Number((await searchParams).step ?? '1');
  const step = Number.isInteger(raw) && raw >= 1 && raw <= 4 ? raw : 1;
  const state = (i: number): StepState => (i + 1 < step ? 'done' : i + 1 === step ? 'now' : 'todo');
  return (
    <>
      <SampleNote screen="PLT-04" />
      <PageHead
        title="분양 사이트 생성"
        desc="계약을 마친 업체의 사이트를 만들고 관리자 계정·기본 설정을 자동으로 준비합니다."
        actions={
          <ButtonLink href="/franchise/platform" variant="ghost">
            업체 목록
          </ButtonLink>
        }
      />
      <Notice>
        <p>
          상담 · 계약 완료 → <b>사이트 생성(이 화면)</b> → 업체 설정 → 본사 점검 → 오픈
        </p>
      </Notice>
      <Steps items={STEP_LABELS.map((l, i) => ({ label: `${i + 1}. ${l}`, state: state(i), href: `${BASE}?step=${i + 1}` }))} />
      <StepBody step={step} />
      <BtnRow>
        {step > 1 ? (
          <ButtonLink href={`${BASE}?step=${step - 1}`} variant="ghost">
            이전
          </ButtonLink>
        ) : null}
        {step < 4 ? (
          <ButtonLink href={`${BASE}?step=${step + 1}`}>다음: {STEP_LABELS[step]}</ButtonLink>
        ) : (
          <ButtonLink href="/franchise/platform">사이트 생성</ButtonLink>
        )}
      </BtnRow>
    </>
  );
}
