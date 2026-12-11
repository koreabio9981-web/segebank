import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { SampleNote, Tabs } from '@/ui/kit';
import { MPage, Note, Notice, ms } from '@/ui/membership/parts';

export const metadata: Metadata = { title: '홈 화면에 추가' };

type Props = { searchParams: Promise<{ os?: string }> };

const IOS = [
  { t: '아래쪽 가운데 공유 버튼을 누르세요', d: '사파리 화면 아래 네모에 화살표(□↑)가 있는 버튼입니다.', pic: 'bottom' },
  { t: '목록을 내려 "홈 화면에 추가"를 누르세요', d: '보이지 않으면 목록 맨 아래 "작업 편집"에서 켤 수 있어요.', pic: 'mid' },
  { t: '오른쪽 위 "추가"를 누르세요', d: '홈 화면에 소개뱅크 아이콘이 생깁니다.', pic: 'top' },
] as const;

const ANDROID = [
  { t: '화면 아래 [앱 설치] 안내가 뜨면 누르세요', d: '크롬이 설치 신호를 주면 아래 [지금 설치] 버튼도 바로 쓸 수 있어요.', pic: 'bottom' },
  { t: '안내가 없으면 오른쪽 위 ⋮ 메뉴를 누르세요', d: '메뉴에서 "앱 설치" 또는 "홈 화면에 추가"를 고릅니다.', pic: 'top' },
  { t: '[설치]를 눌러 마치세요', d: '홈 화면과 앱 목록에 소개뱅크가 생깁니다.', pic: 'mid' },
] as const;

function Pic({ kind }: { kind: 'bottom' | 'mid' | 'top' }) {
  if (kind === 'mid')
    return (
      <span className={`${ms.pic} ${ms.picMid}`} aria-hidden="true">
        <i />
        <i className={ms.hl} />
        <i />
      </span>
    );
  return (
    <span className={kind === 'top' ? `${ms.pic} ${ms.picTop}` : ms.pic} aria-hidden="true">
      {kind === 'bottom' ? <i /> : null}
      <i className={ms.hl} />
      {kind === 'bottom' ? <i /> : null}
    </span>
  );
}

export default async function InstallPage({ searchParams }: Props) {
  const { os } = await searchParams;
  const android = os === 'android';
  const steps = android ? ANDROID : IOS;
  return (
    <MPage
      title="홈 화면에 추가"
      back="/"
      foot={
        <>
          {android ? (
            <ButtonLink href="/install?os=android" className={ms.full}>
              지금 설치
            </ButtonLink>
          ) : null}
          <ButtonLink href="/" variant={android ? 'ghost' : 'primary'} className={ms.full}>
            확인
          </ButtonLink>
        </>
      }
    >
      <SampleNote screen="ACC-09" />
      <Tabs
        items={[
          { label: '아이폰', href: '/install' },
          { label: '안드로이드', href: '/install?os=android' },
        ]}
        active={android ? '안드로이드' : '아이폰'}
      />
      <Note>
        {android ? '크롬에서 따라 해 주세요.' : '사파리에서 따라 해 주세요. 아이폰에서는 사파리에서만 홈 화면에 추가할 수 있어요.'}
      </Note>
      <ol className={ms.steps}>
        {steps.map((st) => (
          <li key={st.t}>
            <b>{st.t}</b>
            <span>{st.d}</span>
            <Pic kind={st.pic} />
          </li>
        ))}
      </ol>
      <Notice tone="warn" title="카카오톡·네이버 앱 안에서 열었나요?">
        이 화면에서는 설치할 수 없어요. 오른쪽 위 ⋮ → &quot;다른 브라우저로 열기&quot;를 눌러 사파리(아이폰)나 크롬(안드로이드)에서 열어
        주세요.
      </Notice>
      <Note>알림 허용은 첫 주문을 마친 뒤에 물어봅니다. PC에서는 휴대폰으로 이 주소를 열어 홈 화면에 추가해 주세요.</Note>
    </MPage>
  );
}
