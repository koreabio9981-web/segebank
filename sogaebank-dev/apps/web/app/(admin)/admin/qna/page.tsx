import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, PageHead, SampleNote, Select, Stats, Table, Toolbar, cx } from '@/ui/kit';
import { SmallButton, ax } from '@/ui/admin/AdminKit';
import { qnas, sellerQnas } from '@/mock/admin';

export const metadata: Metadata = { title: '문의 관리' };

export default function QnaAdminPage() {
  const open = qnas.filter((q) => q.status === '답변대기');
  const cur = open[0]!;
  return (
    <>
      <SampleNote screen="ADM-18" />
      <PageHead title="문의 관리" desc="회원이 관리자에게 보낸 1:1 문의에 답하고, 판매자 상품 문의는 모니터링합니다." />
      <Stats
        items={[
          { label: '답변 대기', value: `${open.length}건`, tone: 'pri' },
          { label: '지연 (2영업일 넘음)', value: `${open.filter((q) => q.late).length}건`, tone: 'bad' },
          { label: '이번 주 답변', value: '23건' },
        ]}
      />
      <Card title="회원 → 관리자 문의">
        <Toolbar>
          <Field label="상태">
            <Select options={['전체', '답변대기', '답변완료']} />
          </Field>
          <Field label="분류">
            <Select options={['전체', '출금', '수당', '주문', '기타']} />
          </Field>
          <Field label="기간">
            <Select options={['최근 7일', '최근 30일', '전체']} />
          </Field>
        </Toolbar>
        <Table
          cols={[
            {
              key: 'title',
              label: '제목',
              render: (r) => (
                <>
                  <b>{r.title}</b> {r.late ? <Badge tone="bad">지연</Badge> : null}
                </>
              ),
            },
            { key: 'cat', label: '분류' },
            { key: 'member', label: '회원' },
            { key: 'date', label: '날짜' },
            { key: 'status', label: '상태', render: (r) => <Badge tone={r.status === '답변대기' ? 'warn' : 'ok'}>{r.status}</Badge> },
            {
              key: 'answer',
              label: '답변',
              render: (r) => (r.answer ? <span className={cx.muted}>{r.answer}</span> : <SmallButton variant="primary">답변</SmallButton>),
            },
          ]}
          rows={qnas.map((q) => ({ ...q }))}
        />
      </Card>
      <Card title={`답변 작성: ${cur.title}`}>
        <p className={cx.muted}>
          {cur.member} · {cur.date} · {cur.cat}
        </p>
        <p>12/10 밤에 출금을 신청했는데 오늘 보니 상태가 보류로 바뀌어 있습니다. 왜 그런지 알려 주세요.</p>
        <Field label="답변" help="회원에게 알림으로 보냅니다. 개인정보(계좌 전체 번호 등)는 적지 마세요.">
          <textarea
            className={ax.textarea}
            defaultValue="계좌가 등록되지 않아 보류되었습니다. 오피스 > 금융정보 수정에서 계좌를 등록하시면 다음 영업일 배치에 포함됩니다."
          />
        </Field>
        <Button>답변 등록</Button>
      </Card>
      <Card title="판매자 상품 문의 (모니터링)">
        <Table
          cols={[
            { key: 'title', label: '제목' },
            { key: 'seller', label: '판매자' },
            { key: 'date', label: '날짜' },
            { key: 'status', label: '상태', render: (r) => <Badge tone={r.status === '답변대기' ? 'warn' : 'ok'}>{r.status}</Badge> },
          ]}
          rows={sellerQnas.map((q) => ({ ...q }))}
        />
        <p className={cx.muted}>판매자 상품 문의는 조회만 합니다. 답변은 판매자센터에서 판매자가 합니다.</p>
      </Card>
    </>
  );
}
