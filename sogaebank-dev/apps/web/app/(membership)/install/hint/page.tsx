import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { won, SampleNote } from '@/ui/kit';
import { Note, ms } from '@/ui/membership/parts';
import { ITEMS } from '@/mock/myshop';

export const metadata: Metadata = { title: '설치 안내' };

export default function InstallHintPage() {
  const behind = ITEMS.filter((p) => p.img).slice(0, 4);
  return (
    <div className={ms.page}>
      <SampleNote screen="ACC-10">같은 브라우저 3번째 방문 때 몰 화면 위에 한 번 뜨는 안내</SampleNote>
      <div className={ms.stage}>
        <div className={ms.behind} aria-hidden="true">
          <div className={ms.behindBar} />
          <div className={ms.behindBanner} />
          <div className={ms.behindGrid}>
            {behind.map((p) => (
              <div key={p.id}>
                <img src={p.img ?? ''} alt="" />
                {p.name}
                <br />
                <b>{won(p.price)}</b>
              </div>
            ))}
          </div>
        </div>
        <div className={ms.dim} aria-hidden="true" />
        <section className={ms.sheet} role="dialog" aria-modal="false" aria-labelledby="hint-t">
          <div className={ms.grip} aria-hidden="true" />
          <div className={ms.sheetHead}>
            <span className={ms.appIcon}>
              <Icon name="home" size={24} />
            </span>
            <div>
              <h2 id="hint-t">소개뱅크를 홈 화면에 추가할까요?</h2>
              <p>다음부터 한 번에 열리고 배송 알림을 받을 수 있어요.</p>
            </div>
          </div>
          <div className={ms.two}>
            <ButtonLink href="/" variant="ghost">
              나중에
            </ButtonLink>
            <ButtonLink href="/install">추가하기</ButtonLink>
          </div>
        </section>
      </div>
      <Note>
        [나중에]를 누르거나 바깥을 누르면 7일 동안 다시 묻지 않습니다. 결제·가입 단계·환불 중에는 띄우지 않고, PC와 앱 안 브라우저에서는
        보이지 않습니다.
      </Note>
    </div>
  );
}
