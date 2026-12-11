import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { SampleNote } from '@/ui/kit';
import { OpenSteps, SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { OPEN_STEPS, SHOP, SLUG_EXAMPLES } from '@/mock/myshop';

export const metadata: Metadata = { title: '쇼핑몰 만들기 1/4 · 주소' };

export default function OpenStep1() {
  return (
    <ShopPage
      title="쇼핑몰 만들기 (1/4)"
      foot={
        <div className={ss.two}>
          <ButtonLink href="/myshop" variant="ghost">
            이전
          </ButtonLink>
          <ButtonLink href="/myshop/open/2">다음</ButtonLink>
        </div>
      }
    >
      <SampleNote screen="SHOP-02" />
      <OpenSteps step={1} labels={OPEN_STEPS} />
      <SBox>
        <h2 className={ss.stepTitle}>쇼핑몰 주소를 정해 주세요</h2>
        <p className={ss.stepDesc}>손님이 들어오는 주소예요. 30일에 한 번 바꿀 수 있어요.</p>
        <label className={ss.slug}>
          <span className="sr-only">쇼핑몰 주소</span>
          <input
            defaultValue={SHOP.slug}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            maxLength={20}
            aria-describedby="slug-msg"
          />
          <span aria-hidden="true">.sogaebank.com</span>
        </label>
        <p id="slug-msg" className={ss.ok} aria-live="polite">
          ✔ 사용할 수 있는 주소입니다
        </p>
      </SBox>
      <p className={ss.note}>
        영문 소문자·숫자·하이픈(-) 3~20자. 예: {SLUG_EXAMPLES.ok.join(', ')} · 사용 불가: {SLUG_EXAMPLES.ng.join(', ')}, 다른 회사 이름 등
        (주소 전체나 하이픈으로 나눈 단어가 금칙어일 때)
      </p>
    </ShopPage>
  );
}
