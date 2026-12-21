import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SampleNote } from '@/ui/kit';
import { OpenSteps, SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { OPEN_STEPS, SHOP } from '@/mock/myshop';

export const metadata: Metadata = { title: '쇼핑몰 만들기 2/4 · 소개' };

export default function OpenStep2() {
  return (
    <ShopPage
      title="쇼핑몰 만들기 (2/4)"
      foot={
        <div className={ss.two}>
          <ButtonLink href="/myshop/open/1" variant="ghost">
            이전
          </ButtonLink>
          <ButtonLink href="/myshop/open/3">다음</ButtonLink>
        </div>
      }
    >
      <SampleNote screen="SHOP-03" />
      <OpenSteps step={2} labels={OPEN_STEPS} />
      <SBox>
        <h2 className={ss.stepTitle}>쇼핑몰을 소개해 주세요</h2>
        <p className={ss.stepDesc}>손님 화면 맨 위에 보이는 내용이에요.</p>
        <div className={ss.avatarRow}>
          <span className={ss.avatar}>
            <Icon name="user" size={34} />
          </span>
          <ButtonLink href="/myshop/open/2" variant="ghost">
            프로필 사진 고르기 (선택)
          </ButtonLink>
        </div>
        <label className={ss.field}>
          쇼핑몰 이름 *
          <input className={ss.input} defaultValue={SHOP.title} maxLength={20} />
          <small>{SHOP.title.length}/20</small>
        </label>
        <label className={ss.field}>
          소개글
          <textarea className={ss.textarea} defaultValue={SHOP.intro} maxLength={100} rows={4} />
          <small>{SHOP.intro.length}/100</small>
        </label>
      </SBox>
      <p className={ss.note}>
        ⚠ 수익을 약속하거나 투자처럼 보이는 표현은 쓸 수 없어요(법 위반 위험). 전화번호·다른 사이트 주소도 넣을 수 없어요.
      </p>
    </ShopPage>
  );
}
