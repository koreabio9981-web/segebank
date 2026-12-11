import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Field, FormGrid, Input, PageHead, SampleNote, Select } from '@/ui/kit';
import { Callout, DropZone, Steps, sx } from '@/ui/seller';
import { APPLY_STEPS, CATEGORIES, SALE_MODE_LABEL, application } from '@/mock/seller';

export const metadata: Metadata = { title: '판매자 입점 신청' };

const DOCS = [
  { label: '사업자등록증 사본 *' },
  { label: '통신판매업 신고증 사본 *' },
  { label: '정산 계좌 통장 사본 *' },
  { label: '인허가 서류 (건강기능식품·의료기기 등 취급 시, 최대 5개)' },
];

type Props = { searchParams: Promise<{ re?: string }> };

export default async function SellerApply({ searchParams }: Props) {
  const { re } = await searchParams;
  const reapply = re === '1';
  const v = (x: string) => (reapply ? x : undefined);

  return (
    <>
      <SampleNote screen="SEL-01" />
      <PageHead title="판매자 입점 신청" desc="사업자 정보와 서류를 받아 관리자 심사로 넘깁니다. * 표시는 필수입니다." />
      <Steps items={APPLY_STEPS} current={1} />
      {reapply ? (
        <Callout tone="bad">
          <p>
            <b>반려 사유:</b> {application.rejectReason} — 고친 뒤 다시 신청해 주세요.
          </p>
        </Callout>
      ) : (
        <Callout tone="warn">
          <p>입점 신청 후 관리자가 승인해야 상품을 등록할 수 있습니다. 보통 1~2 영업일이 걸립니다.</p>
        </Callout>
      )}

      <Card title="1. 사업자 정보">
        <FormGrid>
          <Field label="상호(회사명) *" help="사업자등록증의 상호와 같게 적어 주세요">
            <Input defaultValue={v(application.company)} placeholder="예) 예시상회" maxLength={100} />
          </Field>
          <Field label="대표자 *">
            <Input defaultValue={v(application.ceo)} placeholder="대표자 이름" maxLength={50} />
          </Field>
          <Field label="사업자등록번호 *" help="000-00-00000 형식, 하이픈 자동 입력">
            <Input defaultValue={v(application.bizNo)} placeholder="000-00-00000" inputMode="numeric" />
          </Field>
          <Field label="통신판매업 신고번호 *">
            <Input placeholder="예) 제 2026-서울○○-0000호" />
          </Field>
          <Field label="담당자 연락처 *">
            <Input placeholder="010-0000-0000" inputMode="numeric" />
          </Field>
          <Field label="이메일 *" help="심사 결과를 이 주소로 보내 드립니다">
            <Input type="email" placeholder="seller@example.com" />
          </Field>
          <Field label="주력 카테고리">
            <Select options={['선택', ...CATEGORIES]} defaultValue="선택" aria-label="주력 카테고리" />
          </Field>
        </FormGrid>
      </Card>

      <Card title="2. 판매 방식 · 정산 계좌">
        <Field
          label="희망 판매 방식"
          help="판매 방식과 수수료율은 관리자가 승인 때 정합니다. 위탁·중개 판매만 신청할 수 있으며, 중개 상품은 PV가 없습니다"
        >
          <div className={sx.radios} role="radiogroup" aria-label="희망 판매 방식">
            {(['CONSIGN', 'MARKET'] as const).map((m) => (
              <label key={m} className={sx.radio}>
                <input type="radio" name="wishMode" defaultChecked={m === application.wishMode} />
                {SALE_MODE_LABEL[m]}
              </label>
            ))}
          </div>
        </Field>
        <FormGrid>
          <Field label="은행 *">
            <Select options={['은행 선택', '예시은행', '가나은행', '다라은행']} defaultValue="은행 선택" aria-label="은행" />
          </Field>
          <Field label="계좌번호 *" help="숫자·하이픈 10~20자, 암호화해 저장합니다">
            <Input inputMode="numeric" placeholder="000-0000-0000" />
          </Field>
          <Field label="예금주 *" help="상호 또는 대표자와 같아야 합니다">
            <Input placeholder="예금주" />
          </Field>
        </FormGrid>
      </Card>

      <Card title="3. 서류 올리기">
        <p className={sx.muted}>PDF·JPG·PNG, 파일당 10MB 이하. 휴대폰에서는 [사진 찍기]로 바로 올릴 수 있습니다.</p>
        <FormGrid>
          {DOCS.map((d) => (
            <Field key={d.label} label={d.label}>
              <DropZone title="눌러서 파일 선택" help="또는 여기로 끌어다 놓기" />
            </Field>
          ))}
        </FormGrid>
      </Card>

      <Card title="4. 약관 동의">
        <label className={sx.radio}>
          <input type="checkbox" />
          판매자 이용약관 및 수수료 정책(판매 금액의 12%)에 동의합니다 (필수)
        </label>
        <p className={sx.muted}>
          <a href="#terms">약관 보기</a> · 동의 기록은 약관 버전과 함께 저장됩니다.
        </p>
      </Card>

      <div className={sx.formActions}>
        <ButtonLink href="/seller/status" variant="ghost">
          신청 상태 보기
        </ButtonLink>
        <Button>{reapply ? '보완해서 다시 신청' : '입점 신청하기'}</Button>
      </div>
    </>
  );
}
