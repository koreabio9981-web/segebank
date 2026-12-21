import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Field, FormGrid, Input, PageHead, SampleNote } from '@/ui/kit';
import { Actions, oc } from '@/ui/office/parts';
import { ME } from '@/mock/office';

export const metadata: Metadata = { title: '개인정보 수정' };

export default function ProfileEditPage() {
  return (
    <>
      <SampleNote screen="OFF-15" />
      <PageHead title="개인정보 수정" desc="휴대폰 번호를 바꾸면 인증번호 확인 후 저장할 수 있습니다." />
      <Card>
        <form aria-label="개인정보 수정">
          <FormGrid>
            <Field label="이름" help="본인확인 이름이라 직접 바꿀 수 없습니다">
              <div className={oc.inline}>
                <Input defaultValue={ME.name} readOnly />
                <Button variant="ghost">개명 시 본인확인</Button>
              </div>
            </Field>
            <Field label="휴대폰">
              <div className={oc.inline}>
                <Input defaultValue="010-1234-5678" inputMode="tel" />
                <Button variant="ghost">인증번호 받기</Button>
              </div>
            </Field>
            <Field label="이메일">
              <Input type="email" defaultValue={ME.email} />
            </Field>
            <Field label="우편번호">
              <div className={oc.inline}>
                <Input defaultValue="06000" readOnly />
                <Button variant="ghost">주소 찾기</Button>
              </div>
            </Field>
            <Field label="기본 주소">
              <Input defaultValue="서울시 ○○구 ○○로 12" readOnly />
            </Field>
            <Field label="상세 주소">
              <Input defaultValue="101동 1001호" />
            </Field>
          </FormGrid>
          <Actions>
            <Button type="submit" disabled>
              저장
            </Button>
          </Actions>
          <p className={oc.muted}>바뀐 값이 있고 확인을 통과하면 저장 버튼이 켜집니다(시안).</p>
        </form>
      </Card>
    </>
  );
}
