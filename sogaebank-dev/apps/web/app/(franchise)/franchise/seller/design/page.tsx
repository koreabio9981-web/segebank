import type { Metadata } from 'next';
import { PageHead, SampleNote } from '@/ui/kit';
import { ButtonLink } from '@/ui/Button';
import { DesignEditor } from '@/ui/franchise/DesignEditor';
import { Steps } from '@/ui/franchise/parts';
import { B_APPLY, B_ITEMS, B_SWATCH_NAMES } from '@/mock/franchise';
import sw from './swatch.module.css';

export const metadata: Metadata = { title: '독립몰 꾸미기' };

export default function FrSellerDesign() {
  return (
    <>
      <SampleNote screen="SEL-21" />
      <PageHead
        title="독립몰 꾸미기"
        desc="색·로고·배너·메뉴를 정하고 오른쪽 미리보기로 확인한 뒤 오픈합니다. 상품은 내 상품 중 숨김이 아닌 것만 자동 진열됩니다."
        actions={
          <ButtonLink href="/franchise/seller/apply" variant="ghost">
            신청·상태
          </ButtonLink>
        }
      />
      <Steps
        items={[
          { label: '1. 신청', state: 'done', href: '/franchise/seller/apply' },
          { label: '2. 관리자 승인', state: 'done' },
          { label: '3. 꾸미기·오픈', state: 'now' },
        ]}
      />
      <DesignEditor
        swatches={[sw.s0, sw.s1, sw.s2, sw.s3, sw.s4]}
        colorNames={B_SWATCH_NAMES}
        slug={B_APPLY.slug}
        name={B_APPLY.title}
        intro={B_APPLY.intro}
        items={B_ITEMS}
      />
    </>
  );
}
