import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SampleNote } from '@/ui/kit';
import { QrArt, SBox, ShopPage, ss } from '@/ui/myshop/parts';
import { GUEST_HREF, SHOP } from '@/mock/myshop';

export const metadata: Metadata = { title: '개설 완료 · 공유' };

export default function OpenDone() {
  return (
    <ShopPage
      title="개설 완료"
      foot={
        <>
          <ButtonLink href={GUEST_HREF} className={ss.full}>
            내 쇼핑몰 보기 (손님 화면)
          </ButtonLink>
          <ButtonLink href="/myshop/manage" variant="ghost" className={ss.full}>
            내 쇼핑몰 관리로
          </ButtonLink>
        </>
      }
    >
      <SampleNote screen="SHOP-06" />
      <div className={ss.celebrate}>
        <span className={ss.bigIcon}>
          <Icon name="store" size={30} />
        </span>
        <h2>{SHOP.title}이 열렸어요!</h2>
        <p>주소를 공유해 손님을 초대해 보세요.</p>
      </div>
      <Link href={GUEST_HREF} className={ss.url}>
        {SHOP.host}
      </Link>
      <div className={ss.share}>
        <Link href="/myshop/open/done">
          <i aria-hidden="true">
            <Icon name="external" size={18} />
          </i>
          링크 복사
        </Link>
        <a href="#qr">
          <i aria-hidden="true">
            <Icon name="grid" size={18} />
          </i>
          QR 코드
        </a>
        <Link href="/myshop/open/done">
          <i aria-hidden="true">
            <Icon name="message" size={18} />
          </i>
          카카오톡
        </Link>
        <Link href="/myshop/open/done">
          <i aria-hidden="true">
            <Icon name="menu" size={18} />
          </i>
          더보기
        </Link>
      </div>
      <SBox title="QR 코드">
        <div className={ss.qrWrap} id="qr">
          <QrArt seed={SHOP.host} label={`${SHOP.host} QR 코드 (시안 그림)`} />
          <div>
            <p className={ss.note}>휴대폰 카메라로 찍으면 내 쇼핑몰이 열려요. 전단·명함에 넣을 수 있어요.</p>
            <ButtonLink href="/myshop/open/done" variant="ghost">
              이미지 저장
            </ButtonLink>
          </div>
        </div>
      </SBox>
      <SBox title="홈 화면에 추가하기">
        <p className={ss.note}>
          내 쇼핑몰을 앱처럼 바로 열 수 있어요. 아이폰: 공유 → &apos;홈 화면에 추가&apos; / 안드로이드: 메뉴 → &apos;앱 설치&apos;
        </p>
        <Link href="/install" className={ss.more}>
          자세히 보기 →
        </Link>
      </SBox>
      <p className={ss.note}>
        공유 글에는 금액이나 수익을 약속하는 문구를 넣지 마세요. 카카오톡 공유는 쇼핑몰 이름과 소개글 앞부분만 보냅니다.
      </p>
    </ShopPage>
  );
}
