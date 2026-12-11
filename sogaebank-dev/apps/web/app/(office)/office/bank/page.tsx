import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote, Select } from '@/ui/kit';
import { Actions, Callout, oc } from '@/ui/office/parts';
import { ME } from '@/mock/office';

export const metadata: Metadata = { title: '금융정보 수정' };

export default function BankPage() {
  return (
    <>
      <SampleNote screen="OFF-17" />
      <PageHead title="금융정보 수정" desc="수당 받을 계좌와 원천징수 신고용 주민등록번호를 관리합니다." />
      <Card
        title={
          <>
            수당 받을 계좌 <Badge tone="ok">확인 완료</Badge>
          </>
        }
      >
        <p style={{ margin: '0 0 14px' }}>
          {ME.bank.name} {ME.bank.masked} · {ME.bank.holder} · {ME.bank.verifiedAt} 확인
        </p>
        <form aria-label="계좌 변경">
          <FormGrid>
            <Field label="은행">
              <Select options={['국민은행', '신한은행', '우리은행', '하나은행', '농협', '기업은행']} />
            </Field>
            <Field label="계좌번호" help="숫자만 입력 (하이픈 자동 제거)">
              <Input inputMode="numeric" placeholder="계좌번호" autoComplete="off" />
            </Field>
            <Field label="예금주" help="회원 이름과 같아야 합니다">
              <Input defaultValue={ME.name} readOnly />
            </Field>
          </FormGrid>
          <Callout tone="warn">
            예금주가 회원 이름과 같아야 합니다. 주민등록번호는 수당을 처음 받기 전에 원천징수 신고용으로 한 번만 받고 암호화해 보관합니다.
          </Callout>
          <Actions>
            <Button type="submit">계좌 확인 및 저장</Button>
          </Actions>
        </form>
      </Card>
      <Card
        title={
          <>
            주민등록번호 (원천징수 신고용, 1회 등록) <Badge tone="ok">등록됨</Badge>
          </>
        }
      >
        <p style={{ margin: '0 0 8px' }}>등록됨 ({ME.taxIdRegisteredAt}) · 번호는 보안을 위해 표시하지 않습니다.</p>
        <p className={oc.muted}>소득세법에 따른 지급명세서 제출에만 쓰이며 암호화해 보관합니다. 등록하지 않으면 수당 지급이 보류됩니다.</p>
      </Card>
    </>
  );
}
