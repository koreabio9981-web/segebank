import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/ui/Button';
import { SampleNote } from '@/ui/kit';
import { OpenSteps, SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { OPEN_STEPS, SHOP, TEMPLATES } from '@/mock/myshop';

export const metadata: Metadata = { title: '쇼핑몰 만들기 4/4 · 진열' };

export default function OpenStep4() {
  const tpl = TEMPLATES.find((t) => t.key === SHOP.template)?.label ?? '기본';
  return (
    <ShopPage
      title="쇼핑몰 만들기 (4/4)"
      foot={
        <div className={ss.two}>
          <ButtonLink href="/myshop/open/3" variant="ghost">
            이전
          </ButtonLink>
          <ButtonLink href="/myshop/open/done">내 쇼핑몰 열기</ButtonLink>
        </div>
      }
    >
      <SampleNote screen="SHOP-05" />
      <OpenSteps step={4} labels={OPEN_STEPS} />
      <SBox>
        <h2 className={ss.stepTitle}>어떤 상품을 보여 줄까요?</h2>
        <fieldset className={`${ss.choices} ${ss.fs}`}>
          <legend className="sr-only">진열 방식</legend>
          <label className={ss.choice}>
            <input type="radio" name="mode" value="ALL" defaultChecked />
            <b>전체 상품 자동 진열 (추천)</b>
            <span>새 상품도 자동으로 올라가요.</span>
          </label>
          <label className={ss.choice}>
            <input type="radio" name="mode" value="PICK" />
            <b>내가 직접 고르기</b>
            <span>개설 후 [진열 상품]에서 고를 수 있어요.</span>
          </label>
        </fieldset>
      </SBox>
      <SBox title="개설 전 확인">
        <dl className={ss.summary}>
          <div>
            <dt>주소</dt>
            <dd>
              <Link href="/myshop/open/1">{SHOP.host}</Link>
            </dd>
          </div>
          <div>
            <dt>이름</dt>
            <dd>
              <Link href="/myshop/open/2">{SHOP.title}</Link>
            </dd>
          </div>
          <div>
            <dt>디자인</dt>
            <dd>
              <Link href="/myshop/open/3">{tpl}</Link>
            </dd>
          </div>
        </dl>
        <label className={ss.check}>
          <input type="checkbox" name="rules" />
          <span>개인몰 운영 규칙(과장 광고 금지, 가격 변경 불가, 본사 밖 거래 유도 금지)에 동의합니다 (필수)</span>
        </label>
      </SBox>
    </ShopPage>
  );
}
