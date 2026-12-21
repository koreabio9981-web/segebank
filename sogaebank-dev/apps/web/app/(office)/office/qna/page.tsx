import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote, Select } from '@/ui/kit';
import { Accordion, Actions, Callout, oc } from '@/ui/office/parts';
import { QNAS } from '@/mock/office';

export const metadata: Metadata = { title: '1:1 문의' };

export default function QnaPage() {
  return (
    <>
      <SampleNote screen="OFF-19" />
      <PageHead title="1:1 문의" desc="수당·출금·조직 관련 문의를 남기면 영업일 기준 1~2일 안에 답변 드립니다." />
      <Card title="문의 남기기">
        <form aria-label="1:1 문의">
          <FormGrid>
            <Field label="문의 종류">
              <Select options={['수당·정산', '출금·계좌', '조직·배치', '판매원 등록·탈퇴', '기타']} />
            </Field>
            <Field label="제목" help="50자 이하">
              <Input maxLength={50} placeholder="제목을 입력해 주세요" />
            </Field>
          </FormGrid>
          <Field label="내용" help="0 / 2,000자">
            <textarea className={oc.textarea} rows={4} maxLength={2000} placeholder="문의 내용을 입력해 주세요" />
          </Field>
          <Callout tone="warn">계좌번호·주민등록번호는 적지 마세요.</Callout>
          <Actions>
            <Button type="submit">등록</Button>
          </Actions>
        </form>
      </Card>
      <Card title="내 문의">
        <Accordion
          items={QNAS.map((q, i) => ({
            key: q.title,
            open: i === 1,
            title: (
              <>
                <Badge tone={q.status === '답변완료' ? 'ok' : 'warn'}>{q.status}</Badge>
                <span className={oc.accMeta}>[{q.kind}]</span> {q.title}
              </>
            ),
            meta: q.date,
            body: (
              <>
                <p style={{ margin: '0 0 8px' }}>{q.question}</p>
                {q.answer ? (
                  <Callout tone="info" title="답변">
                    {q.answer}
                  </Callout>
                ) : (
                  <p className={oc.muted}>아직 답변이 없습니다.</p>
                )}
              </>
            ),
          }))}
        />
      </Card>
    </>
  );
}
