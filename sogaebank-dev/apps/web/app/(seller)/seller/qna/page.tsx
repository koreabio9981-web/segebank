import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Empty, Field, PageHead, SampleNote, Tabs } from '@/ui/kit';
import { Textarea, sx } from '@/ui/seller';
import { inquiries } from '@/mock/seller';

export const metadata: Metadata = { title: '상품 문의' };

type Props = { searchParams: Promise<{ s?: string }> };

export default async function SellerQna({ searchParams }: Props) {
  const { s } = await searchParams;
  const done = s === 'done';
  const open = inquiries.filter((q) => !q.answer);
  const answered = inquiries.filter((q) => q.answer);
  const rows = done ? answered : open;

  return (
    <>
      <SampleNote screen="SEL-09" />
      <PageHead title="상품 문의" desc="구매자가 남긴 상품·배송 문의에 답변합니다. 답변하면 구매자에게 알림이 갑니다." />
      <Card>
        <Tabs
          items={[
            { label: `미답변 ${open.length}`, href: '/seller/qna' },
            { label: `답변 완료 ${answered.length}`, href: '/seller/qna?s=done' },
          ]}
          active={done ? `답변 완료 ${answered.length}` : `미답변 ${open.length}`}
        />
        {rows.length === 0 ? <Empty title="받은 상품 문의가 없습니다" /> : null}
        {rows.map((q, i) => (
          <details key={q.id} className={sx.fold} open={!done && i === 0}>
            <summary>
              <Badge tone={q.answer ? 'ok' : 'warn'}>{q.answer ? '답변완료' : '답변대기'}</Badge>
              <span className={sx.foldTitle}>{q.title}</span>
              <span className={sx.muted}>
                {q.member} · {q.date}
              </span>
            </summary>
            <div className={sx.foldBody}>
              <p className={sx.muted}>
                상품: {q.product}
                {q.orderNo ? ` · 주문번호 ${q.orderNo}` : ''}
              </p>
              <p className={sx.question}>{q.body}</p>
              {q.answer ? (
                <div className={sx.answer}>
                  <small>내 답변 · {q.answeredAt}</small>
                  {q.answer}
                </div>
              ) : (
                <>
                  <Field label="답변" help="0 / 2,000자 · 구매자 연락처나 외부 결제를 안내하는 문구는 쓸 수 없습니다">
                    <Textarea placeholder="답변 내용을 입력해 주세요" maxLength={2000} rows={4} />
                  </Field>
                  <div className={sx.formActions}>
                    <Button>답변 등록</Button>
                  </div>
                </>
              )}
            </div>
          </details>
        ))}
      </Card>
    </>
  );
}
