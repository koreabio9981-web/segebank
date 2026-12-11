import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SampleNote } from '@/ui/kit';
import { SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { ELIGIBILITY } from '@/mock/myshop';

export const metadata: Metadata = { title: '내 쇼핑몰 소개' };

export default function MyShopIntro() {
  const ready = ELIGIBILITY.every((e) => e.ok);
  return (
    <ShopPage
      title="내 쇼핑몰"
      wide
      foot={
        <ButtonLink href="/myshop/open/1" className={ss.full}>
          내 쇼핑몰 만들기
        </ButtonLink>
      }
    >
      <SampleNote screen="SHOP-01" />
      <div className={ss.split}>
        <section className={ss.intro}>
          <span className={ss.introIcon}>
            <Icon name="store" size={30} />
          </span>
          <div>
            <h2>나만의 쇼핑몰을 무료로 열어 보세요</h2>
            <p>
              소개뱅크 상품을 내 이름으로 소개하고 공유할 수 있어요. 소비자 회원(판매원 아님)이 내 쇼핑몰에서 산 상품은 내 판매 실적이
              됩니다. 판매원 회원이 산 상품은 그 회원 본인의 실적이에요.
            </p>
          </div>
        </section>
        <div>
          <SBox title="개설 조건">
            <ul className={ss.checks}>
              {ELIGIBILITY.map((e) => (
                <li key={e.label}>
                  <span className={ss.tick}>
                    <Icon name="check" size={16} />
                  </span>
                  {e.label}
                  {!e.ok && e.href ? <Link href={e.href}>하러 가기</Link> : null}
                </li>
              ))}
            </ul>
          </SBox>
          <p className={ss.note}>
            결제·배송·교환·고객센터는 소개뱅크 본사가 처리합니다. 상품 가격과 설명은 본사 정보 그대로 보입니다. 개인몰만을 위한 별도 수당은
            없습니다.
          </p>
          {!ready ? <p className={ss.bad}>조건을 모두 채우면 쇼핑몰을 만들 수 있어요.</p> : null}
        </div>
      </div>
    </ShopPage>
  );
}
