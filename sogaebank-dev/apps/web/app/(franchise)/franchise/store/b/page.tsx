import type { Metadata } from 'next';
import { SampleNote } from '@/ui/kit';
import { StoreFront } from '@/ui/franchise/StoreFront';
import { B_APPLY, B_ITEMS } from '@/mock/franchise';
import l from '../store-layout.module.css';
import b from './brand.module.css';

export const metadata: Metadata = { title: '독립몰 손님 화면' };

export default function FrStoreB() {
  return (
    <>
      <div className={l.note}>
        <SampleNote screen="SF-03 · 분양 B 독립몰 (greenfarm.sogaebank.com)" />
      </div>
      <div className={l.store}>
        <StoreFront
          variant="b"
          brandClass={b.brand}
          name={B_APPLY.title}
          intro={B_APPLY.intro}
          menus={['전체', '김치', '정육', '공지']}
          banner="갓 담근 김치, 주문 다음 날 받아 보세요"
          bannerSub="소개뱅크 계정으로 로그인해서 바로 주문할 수 있어요."
          items={B_ITEMS}
          cart={2}
          footer={
            <>
              <p>
                판매자: 그린팜 스토어 (대표 김○○ · 사업자 000-00-00000 · 통신판매업 2026-예시-0000) · 주문·결제는 (주)소개뱅크 시스템으로
                처리됩니다.
              </p>
              <p>고객센터: 000-0000-0000 · 소개뱅크</p>
            </>
          }
        />
      </div>
      <p className={l.help}>
        상품을 누르면 소개뱅크 몰과 같은 상품 상세·주문 화면이 이 독립몰 머리말·꼬리말로 열립니다. 회원은 소개뱅크 공통 계정이며, 이
        판매자의 상품만 진열됩니다. 품절 상품은 누를 수 있지만 구매할 수 없습니다.
      </p>
    </>
  );
}
