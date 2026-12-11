import type { Metadata } from 'next';
import { SampleNote } from '@/ui/kit';
import { StoreFront } from '@/ui/franchise/StoreFront';
import { C_ITEMS, PARTNER, PARTNER_SETTINGS as P } from '@/mock/franchise';
import l from '../store-layout.module.css';
import c from './brand.module.css';

export const metadata: Metadata = { title: '업체 몰 손님 화면' };

export default function FrStoreC() {
  return (
    <>
      <div className={l.note}>
        <SampleNote screen="C-03 · 분양 C 업체 몰 (healthplus.example.com)" />
      </div>
      <div className={l.store}>
        <StoreFront
          variant="c"
          brandClass={c.brand}
          name={PARTNER.name}
          menus={['전체', '건강기기', '건강식품', '생활', '공지']}
          search={`${PARTNER.name}에서 검색`}
          banner={`${PARTNER.name} 오픈 기념 전 상품 무료배송`}
          bannerSub={`${PARTNER.name} 회원 전용 혜택 (소개뱅크 회원과 별도 가입)`}
          items={C_ITEMS}
          footer={
            <>
              <p>
                상호 {P.company} · 대표 {P.ceo} · 사업자등록번호 {P.bizNo} · 통신판매업 {P.mailOrder} · 개인정보보호책임자{' '}
                {P.privacyOfficer} · 고객센터 {P.phone}
              </p>
              <p>결제대행: {P.company} 자체 PG 계약 · 이 쇼핑몰은 소개뱅크 쇼핑몰 솔루션으로 만들어졌습니다.</p>
            </>
          }
        />
      </div>
      <p className={l.help}>
        회원은 소개뱅크와 완전히 별도입니다. 같은 아이디가 다른 업체에 있어도 됩니다(업체 번호 + 아이디로 구분). 결제 대금은 업체 계좌로
        바로 들어갑니다.
      </p>
    </>
  );
}
