import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SampleNote } from '@/ui/kit';
import { Box, Notice, ms } from '@/ui/membership/parts';
import { OFFLINE_SAVED } from '@/mock/membership';

export const metadata: Metadata = { title: '인터넷 연결이 끊겼어요' };

export default function OfflinePage() {
  return (
    <div className={ms.page}>
      <SampleNote screen="ACC-11" />
      <div className={ms.done}>
        <span className={ms.doneIcon}>
          <Icon name="globe" size={30} />
        </span>
        <h1>인터넷 연결이 끊겼어요</h1>
        <p>연결되면 자동으로 다시 불러옵니다.</p>
      </div>
      <Notice tone="bad" title="결제 중이었다면">
        주문 내역에서 결과를 꼭 확인하세요. 연결이 돌아와도 결제를 자동으로 다시 요청하지 않습니다.
      </Notice>
      <Box title="최근 본 화면">
        <ul className={ms.saved}>
          {OFFLINE_SAVED.map((x) => (
            <li key={x.title}>
              {x.title}
              <span>{x.saved}</span>
            </li>
          ))}
        </ul>
      </Box>
      <p className={ms.note}>저장된 화면은 저장 시각 기준이며, 그 화면의 버튼은 연결될 때까지 누를 수 없습니다.</p>
      <div className={ms.foot}>
        <ButtonLink href="/offline" className={ms.full}>
          다시 시도
        </ButtonLink>
      </div>
    </div>
  );
}
