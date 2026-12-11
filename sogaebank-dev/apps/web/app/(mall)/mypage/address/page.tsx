import type { Metadata } from 'next';
import { MOCK_ADDRESSES } from '@/mock/mall';
import { Card } from '@/ui/Card';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote } from '@/ui/kit';
import { BackLink, os } from '@/ui/mall/OrderParts';
import { sampleCtx } from '../../_sample/ctx';

export const metadata: Metadata = { title: '배송지 관리', robots: { index: false } };

const MAX = 10;

// MALL-08 마이페이지 · 배송지 관리 (시안: 예시 데이터, 저장은 동작하지 않음). 회원만
export default async function MyAddressPage() {
  await sampleCtx('/mypage/address');
  return (
    <div className={os.page}>
      <SampleNote screen="MALL-08" />
      <BackLink href="/mypage">마이페이지</BackLink>
      <PageHead title="배송지 관리" desc={`배송지는 ${MAX}개까지 저장할 수 있습니다. 기본 배송지는 주문서에 미리 채워집니다.`} />

      <ul className={os.orders}>
        {MOCK_ADDRESSES.map((a) => (
          <li key={a.id} className={os.oc}>
            <div className={os.ocHead}>
              <b>{a.label}</b>
              {a.isDefault ? <Badge tone="pri">기본</Badge> : null}
            </div>
            <p>
              {a.name} · {a.phone}
            </p>
            <p className={os.meta}>
              ({a.zip}) {a.addr1} {a.addr2}
            </p>
            <div className={os.ocActs}>
              <button type="button" className={os.small}>
                수정
              </button>
              {a.isDefault ? null : (
                <>
                  <button type="button" className={os.small}>
                    기본으로
                  </button>
                  <button type="button" className={`${os.small} ${os.smallBad}`}>
                    삭제
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Card title="+ 배송지 추가">
        <FormGrid>
          <Field label="배송지 이름" help="예: 집, 회사 (10자까지)">
            <Input name="label" maxLength={10} placeholder="집" />
          </Field>
          <Field label="받는 분">
            <Input name="name" autoComplete="name" />
          </Field>
          <Field label="연락처" help="010-1234-5678 형식">
            <Input name="phone" inputMode="tel" autoComplete="tel" />
          </Field>
          <Field label="우편번호" help="주소 검색으로만 입력">
            <Input name="zip" readOnly placeholder="주소 검색" />
          </Field>
        </FormGrid>
        <Field label="상세 주소">
          <Input name="addr2" maxLength={50} placeholder="동·호수" />
        </Field>
        <label className={os.check}>
          <input type="checkbox" name="isDefault" />
          <span>기본 배송지로 정하기</span>
        </label>
        <div className={os.ctaRow}>
          <button type="button" className={`${os.small} ${os.smallPri}`} style={{ minHeight: 44 }}>
            배송지 저장
          </button>
        </div>
      </Card>
    </div>
  );
}
