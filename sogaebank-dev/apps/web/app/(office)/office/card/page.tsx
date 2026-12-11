import type { Metadata } from 'next';
import { Button } from '@/ui/Button';
import { KV, PageHead, SampleNote } from '@/ui/kit';
import { Actions, oc } from '@/ui/office/parts';
import { ME } from '@/mock/office';

export const metadata: Metadata = { title: '판매원 등록증' };

/** 확인용 QR 자리 (장식용 무늬, 실제 코드 아님) */
function QrMark() {
  const cells = [
    '1111111010111',
    '1000001001001',
    '1011101011101',
    '1011101000101',
    '1011101010111',
    '1000001001001',
    '1111111010101',
    '0000000011000',
    '1101011100110',
    '0110100101011',
    '1011011010001',
    '0100110110110',
    '1110101001011',
  ];
  return (
    <svg className={oc.qr} viewBox="0 0 13 13" role="img" aria-label="확인용 QR (시안)">
      {cells.flatMap((row, y) =>
        [...row].map((c, x) => (c === '1' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null)),
      )}
    </svg>
  );
}

export default function CardPage() {
  return (
    <>
      <SampleNote screen="OFF-11" />
      <PageHead title="판매원 등록증" desc="판매 시 소비자에게 이 등록증을 보여 주세요." />
      <section className={oc.cert} aria-label="판매원 등록증">
        <div className={oc.certHead}>소개뱅크 다단계판매원 등록증</div>
        <div className={oc.certBody}>
          <KV
            items={[
              ['등록번호', ME.distributorNo],
              ['성명', ME.name],
              ['아이디', ME.id],
              ['등록일', ME.registeredAt],
              ['직급', ME.rank],
              ['회사', '(주)소개뱅크 · 다단계판매업 등록 ○○○'],
              ['공제조합', '직접판매공제조합 ○○○'],
            ]}
          />
        </div>
        <div className={oc.certFoot}>
          <span>
            발급 2026-12-11 09:30
            <br />
            QR로 등록 여부를 확인할 수 있습니다
          </span>
          <QrMark />
        </div>
      </section>
      <p className={oc.muted} style={{ textAlign: 'center' }}>
        판매할 때 수익을 약속하거나 과장하는 설명은 금지됩니다.
      </p>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <Actions>
          <Button variant="ghost">PDF로 저장</Button>
        </Actions>
      </div>
    </>
  );
}
