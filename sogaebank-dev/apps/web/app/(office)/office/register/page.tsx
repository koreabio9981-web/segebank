import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Field, FormGrid, Input, PageHead, SampleNote } from '@/ui/kit';
import { Actions, Callout, Checklist, oc, Steps } from '@/ui/office/parts';

export const metadata: Metadata = { title: '판매원 등록' };

export default function RegisterPage() {
  return (
    <>
      <SampleNote screen="OFF-10" />
      <PageHead title="판매원 등록" desc="몰 회원이 판매원으로 등록하면 추천·수당 기능을 쓸 수 있습니다." />
      <Steps items={['회원가입', '판매원 등록', '등록증 발급']} current={1} />
      <Callout tone="ok">판매원 등록비는 없습니다. 등록이나 자격 유지를 위해 상품을 사야 할 의무도 없습니다.</Callout>
      <form aria-label="판매원 등록">
        <Card title="① 약관 · 후원수당 기준 확인">
          <Checklist
            items={[
              { required: true, label: '다단계판매원 등록 계약 약관에 동의합니다' },
              {
                required: true,
                label: (
                  <>
                    후원수당 산정·지급 기준(v1.0)을 확인했습니다 <Link href="/office/rules">[보기]</Link>
                  </>
                ),
              },
              { required: true, label: '수당 지급을 위한 개인정보(주민등록번호·계좌) 수집·이용에 동의합니다' },
            ]}
          />
        </Card>
        <Card title="② 결격사유 확인">
          <p className={oc.muted} style={{ marginTop: 0 }}>
            아래에 해당하지 않음을 확인합니다.
          </p>
          <Checklist
            items={[
              { required: true, label: '공무원(국가·지방)이 아닙니다' },
              { required: true, label: '미성년자가 아닙니다 (또는 법정대리인 동의를 받았습니다)' },
              { required: true, label: '법인이 아닙니다' },
              { required: true, label: '회사의 지배주주·임직원이 아닙니다' },
              { required: true, label: '방문판매법 위반으로 형을 선고받은 사실이 없습니다' },
            ]}
          />
        </Card>
        <Card title="③ 추천인 · 후원인 · 배치">
          <FormGrid>
            <Field label="추천인" help="가입 때 정한 추천인으로 바꿀 수 없습니다">
              <Input defaultValue="lee22 (이*연)" readOnly />
            </Field>
            <Field label="후원인" help="비우면 자동 배치됩니다">
              <Input placeholder="후원인 아이디" />
            </Field>
          </FormGrid>
          <div className={oc.radio} role="radiogroup" aria-label="배치 위치">
            <label>
              <input type="radio" name="side" defaultChecked /> 자동 배치
            </label>
            <label>
              <input type="radio" name="side" disabled /> 좌
            </label>
            <label>
              <input type="radio" name="side" disabled /> 우
            </label>
          </div>
          <p className={oc.muted}>배치는 등록 후 바꿀 수 없습니다(7일 이내 본인·추천인·후원인 모두 동의 시 1회 예외).</p>
        </Card>
        <Card title="④ 본인 확인">
          <Callout tone="ok">본인확인 완료 (2026-03-02)</Callout>
          <Actions>
            <Button variant="ghost">휴대폰 본인확인</Button>
          </Actions>
        </Card>
        <Actions>
          <Button type="submit" disabled>
            판매원 등록 신청
          </Button>
        </Actions>
        <p className={oc.muted}>필수 항목 8개를 모두 확인하면 신청 버튼이 켜집니다(시안).</p>
      </form>
    </>
  );
}
