import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Field, FormGrid, Input, PageHead, SampleNote, Select, Table } from '@/ui/kit';
import { SmallButton, ax } from '@/ui/admin/AdminKit';
import { notices } from '@/mock/admin';

export const metadata: Metadata = { title: '공지 관리' };

export default function NoticeAdminPage() {
  return (
    <>
      <SampleNote screen="ADM-17" />
      <PageHead
        title="공지 관리"
        desc="회원·판매원·판매자에게 보이는 공지를 작성합니다. 수당 규정 변경 같은 법정 통지는 따로 표시됩니다."
      />
      <Card title="공지 작성">
        <FormGrid>
          <Field label="제목">
            <Input placeholder="공지 제목" />
          </Field>
          <Field label="대상">
            <Select options={['전체', '회원', '판매원', '판매자']} />
          </Field>
          <Field label="구분">
            <Select options={['일반', '법정 통지']} />
          </Field>
          <Field label="게시 기간">
            <Input type="date" defaultValue="2026-12-11" />
          </Field>
        </FormGrid>
        <Field label="내용">
          <textarea className={ax.textarea} placeholder="공지 내용" />
        </Field>
        <label className={ax.check}>
          <input type="checkbox" /> 상단 고정 (최대 3개, 지금 2개)
        </label>
        <div className={ax.btnRow}>
          <Button>등록</Button>
        </div>
      </Card>
      <Card title={`공지 목록 (${notices.length})`}>
        <Table
          cols={[
            {
              key: 'title',
              label: '제목',
              render: (r) => (
                <>
                  {r.pinned ? <Badge tone="pri">고정</Badge> : null} <b>{r.title}</b>
                </>
              ),
            },
            { key: 'target', label: '대상' },
            { key: 'kind', label: '구분', render: (r) => <Badge tone={r.kind === '법정 통지' ? 'acc' : 'sub'}>{r.kind}</Badge> },
            { key: 'date', label: '날짜' },
            {
              key: 'act',
              label: '관리',
              render: () => (
                <div className={ax.btnRow}>
                  <SmallButton>수정</SmallButton>
                  <SmallButton danger>삭제</SmallButton>
                </div>
              ),
            },
          ]}
          rows={notices.map((n) => ({ ...n }))}
        />
      </Card>
    </>
  );
}
