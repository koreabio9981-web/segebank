import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { Field, FormGrid, Input, PageHead, SampleNote, Select, won } from '@/ui/kit';
import { Callout, Textarea, sx } from '@/ui/seller';
import { PricePvPreview } from '@/ui/seller/PricePvPreview';
import { CATEGORIES, SALE_MODE_LABEL, seller } from '@/mock/seller';

export const metadata: Metadata = { title: '상품 개별 등록' };

const NOTICE_FIELDS = ['식품의 유형', '생산자 및 소재지', '제조연월일 · 유통기한', '원산지', '보관 방법', '소비자 상담 전화'];

export default function SellerAdd() {
  return (
    <>
      <SampleNote screen="SEL-05" />
      <PageHead
        title="상품 개별 등록"
        desc="상품 1개를 입력 칸으로 등록합니다. * 표시는 필수입니다."
        actions={
          <ButtonLink href="/seller/bulk" variant="ghost">
            여러 개는 일괄 등록
          </ButtonLink>
        }
      />
      <Callout>
        <p>
          판매가 상한은 <b>{won(seller.priceCap)}</b>(부가세 포함, 관리자 지정)입니다. 내 기본 판매 방식은{' '}
          <b>{SALE_MODE_LABEL[seller.defaultMode]}</b>이며 PV는 판매가로 자동 계산됩니다.
        </p>
      </Callout>

      <Card title="1. 기본 정보">
        <FormGrid>
          <Field label="상품명 *" help="0 / 60자">
            <Input placeholder="예) 유기농 배추김치 2kg" maxLength={60} />
          </Field>
          <Field label="카테고리 *">
            <Select options={['카테고리 선택', ...CATEGORIES]} defaultValue="카테고리 선택" aria-label="카테고리" />
          </Field>
        </FormGrid>
        <PricePvPreview
          initialPrice={24900}
          initialSupply={21900}
          initialMode={seller.defaultMode === 'MARKET' ? 'MARKET' : 'CONSIGN'}
          priceCap={seller.priceCap}
          commissionRate={seller.commissionRate}
          freeShipOver={seller.freeShipOver}
          shipFee={seller.shipFee}
        />
        <FormGrid>
          <Field label="정가 (원)" help="비우면 판매가와 같습니다. 판매가보다 낮을 수 없습니다">
            <Input inputMode="numeric" placeholder="29000" />
          </Field>
          <Field label="재고 *" help="0이면 품절로 등록됩니다 (최대 999,999)">
            <Input inputMode="numeric" defaultValue="120" />
          </Field>
          <Field label="판매 상태 *">
            <Select options={['판매중', '숨김']} defaultValue="판매중" aria-label="판매 상태" />
          </Field>
        </FormGrid>
      </Card>

      <Card title="2. 배송">
        <FormGrid>
          <Field label="배송비 기준">
            <Select
              aria-label="배송비 기준"
              options={[`${won(seller.freeShipOver)} 이상 무료 / 미만 ${won(seller.shipFee)}`, `항상 ${won(seller.shipFee)}`, '무료 배송']}
            />
          </Field>
          <Field label="출고지">
            <Input defaultValue="예시상회 물류창고 (예시 주소)" />
          </Field>
          <Field label="택배사">
            <Select options={['CJ대한통운', '롯데택배', '한진택배', '우체국택배']} aria-label="택배사" />
          </Field>
        </FormGrid>
        <p className={sx.muted}>발송 기한: 결제일 + 영업일 3일 (주말·공휴일 제외)</p>
      </Card>

      <Card title="3. 옵션 · 재고">
        <FormGrid>
          <Field label="옵션" help="예) 크기:2kg/5kg, 맛:보통/매운맛 · 없으면 비워 두세요">
            <Input placeholder="옵션명:값1/값2" />
          </Field>
        </FormGrid>
        <p className={sx.muted}>옵션을 입력하면 옵션별 추가 금액·재고 칸이 나옵니다 (예시)</p>
        <FormGrid>
          <Field label="크기: 2kg · 추가 금액 / 재고">
            <Input defaultValue="0원 / 80" readOnly />
          </Field>
          <Field label="크기: 5kg · 추가 금액 / 재고">
            <Input defaultValue="34,000원 / 40" readOnly />
          </Field>
        </FormGrid>
      </Card>

      <Card title="4. 이미지 · 상세 설명">
        <p className={sx.muted}>대표 이미지 1장(필수) + 추가 이미지 최대 9장 · JPG·PNG·WEBP, 10MB 이하, 500px 이상 권장</p>
        <div className={sx.imgGrid}>
          <div className={`${sx.imgSlot} ${sx.main}`}>
            <img src="/products/p101.jpg" alt="대표 이미지 미리 보기" width={120} height={120} />
            <span className={sx.imgTag}>대표</span>
          </div>
          <div className={sx.imgSlot}>
            <img src="/products/p102.jpg" alt="추가 이미지 미리 보기" width={120} height={120} />
          </div>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={sx.imgSlot}>
              + 사진 추가
            </div>
          ))}
        </div>
        <Field label="상세 설명">
          <div className={sx.detailBox}>
            상세 이미지·글 편집기 자리
            <br />
            (이미지를 끌어다 놓거나 글을 입력)
          </div>
        </Field>
      </Card>

      <Card title="5. 상품 고시 정보">
        <p className={sx.muted}>카테고리 &lsquo;식품&rsquo; 기준 항목입니다. 카테고리를 바꾸면 항목이 바뀝니다.</p>
        <FormGrid>
          {NOTICE_FIELDS.map((f) => (
            <Field key={f} label={`${f} *`}>
              <Input />
            </Field>
          ))}
        </FormGrid>
        <Field label="추가 안내">
          <Textarea placeholder="알레르기 유발 성분 등" rows={3} />
        </Field>
      </Card>

      <div className={sx.formActions}>
        <ButtonLink href="/seller/products" variant="ghost">
          취소
        </ButtonLink>
        <Button>상품 등록</Button>
      </div>
    </>
  );
}
