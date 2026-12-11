import type { Metadata } from 'next';
import Link from 'next/link';
import { MOCK_INQUIRIES } from '@/mock/mall';
import { Card } from '@/ui/Card';
import { Badge, Field, Input, PageHead, SampleNote } from '@/ui/kit';
import { BackLink, os } from '@/ui/mall/OrderParts';
import { sampleCtx } from '../../_sample/ctx';

export const metadata: Metadata = { title: '내 문의', robots: { index: false } };

// MALL-08 마이페이지 · 내 문의 + MALL-09 1:1 문의 쓰기 (시안: 예시 데이터, 저장은 동작하지 않음). 회원만
export default async function MyQnaPage() {
  await sampleCtx('/mypage/qna');
  return (
    <div className={os.page}>
      <SampleNote screen="MALL-08" />
      <BackLink href="/mypage">마이페이지</BackLink>
      <PageHead title="내 문의" desc="고객센터(1:1 문의)와 판매자에게 남긴 문의를 함께 봅니다." />

      <Card title={`문의 ${MOCK_INQUIRIES.length}건`}>
        {MOCK_INQUIRIES.map((q) => (
          <details key={q.id} className={os.acc}>
            <summary>
              <span>{q.title}</span>
              <Badge tone={q.answer ? 'ok' : 'warn'}>{q.answer ? '답변완료' : '답변대기'}</Badge>
              <span className={os.meta}>
                {q.to} · {q.date}
              </span>
            </summary>
            <div className={os.accBody}>
              <p>{q.body}</p>
              {q.orderNo ? (
                <p className={os.meta}>
                  관련 주문 <Link href={`/mypage/orders/${q.orderNo}`}>{q.orderNo}</Link>
                </p>
              ) : null}
              <div className={os.answer}>{q.answer ?? '아직 답변이 없습니다. 영업일 기준 1~2일 안에 답변 드립니다.'}</div>
            </div>
          </details>
        ))}
      </Card>

      <Card title="1:1 문의하기">
        <Field label="제목" help="2~50자">
          <Input name="title" maxLength={50} />
        </Field>
        <div className={os.field}>
          <label htmlFor="qna-body" className={os.lineName}>
            내용
          </label>
          <textarea id="qna-body" name="body" rows={5} maxLength={2000} className={os.textarea} placeholder="10자 이상 입력해 주세요" />
        </div>
        <div className={os.ctaRow}>
          <button type="button" className={`${os.small} ${os.smallPri}`} style={{ minHeight: 44 }}>
            문의 남기기
          </button>
        </div>
        <p className={os.help}>상품에 대한 문의는 상품 상세의 [판매자에게 문의하기]로 남겨 주세요.</p>
      </Card>
    </div>
  );
}
