import type { Metadata } from 'next';
import Link from 'next/link';
import { MOCK_FAQ, type Faq } from '@/mock/mall';
import { Card } from '@/ui/Card';
import { PageHead, SampleNote } from '@/ui/kit';
import { CsContact, CsTabs } from '@/ui/mall/CsParts';
import { firstParam } from '@/ui/mall/format';
import { os } from '@/ui/mall/OrderParts';
import { sampleCtx } from '../_sample/ctx';

export const metadata: Metadata = { title: '자주 묻는 질문' };

const CATS: Faq['cat'][] = ['주문·배송', '결제·포인트', '반품·환불', '회원'];

type Props = { searchParams: Promise<{ c?: string | string[] }> };

// MALL-09 고객센터 · 자주 묻는 질문 (고정 글). PV 질문은 features.mlm=true 사이트에서만. 누구나
export default async function FaqPage({ searchParams }: Props) {
  const c = firstParam((await searchParams).c);
  const cat = CATS.find((x) => x === c);
  const { features } = await sampleCtx();
  const list = MOCK_FAQ.filter((f) => (features.mlm || !f.mlmOnly) && (!cat || f.cat === cat));
  return (
    <div className={os.page}>
      <SampleNote screen="MALL-09" />
      <PageHead title="고객센터" />
      <CsTabs active="자주 묻는 질문" />
      <nav className={os.chips} aria-label="질문 분류">
        <Link href="/faq" className={cat ? undefined : os.chipOn} aria-current={cat ? undefined : 'page'}>
          전체
        </Link>
        {CATS.map((x) => (
          <Link
            key={x}
            href={`/faq?c=${encodeURIComponent(x)}`}
            className={x === cat ? os.chipOn : undefined}
            aria-current={x === cat ? 'page' : undefined}
          >
            {x}
          </Link>
        ))}
      </nav>
      <Card>
        {list.map((f) => (
          <details key={f.q} className={os.acc}>
            <summary>
              <span className={os.meta}>{f.cat}</span>
              <span>{f.q}</span>
            </summary>
            <div className={os.accBody}>
              <p>{f.a}</p>
            </div>
          </details>
        ))}
      </Card>
      <CsContact />
    </div>
  );
}
