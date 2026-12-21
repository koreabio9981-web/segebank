import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Field, Input, PageHead, SampleNote } from '@/ui/kit';
import { Actions, Callout, oc } from '@/ui/office/parts';

export const metadata: Metadata = { title: '비밀번호 변경' };

export default function PasswordPage() {
  return (
    <>
      <SampleNote screen="OFF-16" />
      <PageHead title="비밀번호 변경" desc="변경하면 다른 기기에서는 다시 로그인해야 합니다." />
      <Card>
        <form aria-label="비밀번호 변경" style={{ maxWidth: 480 }}>
          <Field label="현재 비밀번호">
            <Input type="password" autoComplete="current-password" />
          </Field>
          <Field label="새 비밀번호 (영문+숫자 8자 이상)" help="✔ 8자 이상 · ✔ 영문 · ✔ 숫자">
            <Input type="password" autoComplete="new-password" />
          </Field>
          <Field label="새 비밀번호 확인">
            <Input type="password" autoComplete="new-password" />
          </Field>
          <Actions>
            <Button type="submit" disabled>
              변경
            </Button>
          </Actions>
          <p className={oc.muted}>세 칸을 모두 확인하면 변경 버튼이 켜집니다(시안).</p>
        </form>
      </Card>
      <Callout tone="info">비밀번호를 5회 틀리면 계정이 잠기며, 휴대폰 본인확인으로 풀 수 있습니다.</Callout>
    </>
  );
}
