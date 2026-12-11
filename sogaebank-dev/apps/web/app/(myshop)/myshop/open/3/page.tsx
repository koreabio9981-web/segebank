import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { SampleNote } from '@/ui/kit';
import { OpenSteps, SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { OPEN_STEPS, SHOP, TEMPLATES } from '@/mock/myshop';

export const metadata: Metadata = { title: '쇼핑몰 만들기 3/4 · 디자인' };

export default function OpenStep3() {
  return (
    <ShopPage
      title="쇼핑몰 만들기 (3/4)"
      foot={
        <div className={ss.two}>
          <ButtonLink href="/myshop/open/2" variant="ghost">
            이전
          </ButtonLink>
          <ButtonLink href="/myshop/open/4">다음</ButtonLink>
        </div>
      }
    >
      <SampleNote screen="SHOP-04" />
      <OpenSteps step={3} labels={OPEN_STEPS} />
      <SBox>
        <h2 className={ss.stepTitle}>디자인을 골라 주세요</h2>
        <p className={ss.stepDesc}>머리 띠 색과 바탕색이 정해져요.</p>
        <fieldset className={`${ss.choices} ${ss.three} ${ss.fs}`}>
          <legend className="sr-only">디자인 틀</legend>
          {TEMPLATES.map((t) => (
            <label key={t.key} className={ss.choice}>
              <input type="radio" name="template" value={t.key} defaultChecked={t.key === SHOP.template} />
              <span className={ss.swatch} aria-hidden="true">
                <i style={{ background: t.top }} />
                <i style={{ background: t.bottom }} />
              </span>
              <b>{t.label}</b>
              <span>{t.desc}</span>
            </label>
          ))}
        </fieldset>
      </SBox>
      <p className={ss.note}>나중에 [꾸미기]에서 언제든 바꿀 수 있어요.</p>
    </ShopPage>
  );
}
