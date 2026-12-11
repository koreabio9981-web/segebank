import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SampleNote } from '@/ui/kit';
import { oc } from '@/ui/office/parts';
import { ME } from '@/mock/office';

export const metadata: Metadata = { title: '로그아웃' };

export default function LogoutPage() {
  return (
    <>
      <SampleNote screen="OFF-공통" />
      <Card className={oc.confirm}>
        <div className={oc.confirmIcon}>
          <Icon name="logout" size={26} />
        </div>
        <h2>로그아웃할까요?</h2>
        <p>
          {ME.name}({ME.id})님의 오피스와 쇼핑몰에서 함께 로그아웃됩니다. 공용 기기라면 꼭 로그아웃해 주세요.
        </p>
        <form className={oc.confirmBtns} aria-label="로그아웃 확인">
          <Button type="submit">로그아웃</Button>
          <ButtonLink href="/office" variant="ghost">
            취소
          </ButtonLink>
        </form>
      </Card>
    </>
  );
}
