import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, Input, PageHead, SampleNote, Toolbar } from '@/ui/kit';
import { Accordion, oc } from '@/ui/office/parts';
import { NOTICES } from '@/mock/office';

export const metadata: Metadata = { title: '공지사항' };

export default function NoticePage() {
  return (
    <>
      <SampleNote screen="OFF-18" />
      <PageHead title="공지사항" desc="판매원·회원 대상 공지입니다. 수당 기준 변경 통지는 맨 위에 고정됩니다." />
      <Card>
        <Toolbar>
          <Input placeholder="제목·본문 검색 (2자 이상)" aria-label="공지 검색" />
          <Button>검색</Button>
        </Toolbar>
        <Accordion
          items={NOTICES.map((n, i) => ({
            key: n.title,
            open: i === 0,
            title: (
              <>
                {n.important ? <Badge tone="bad">중요</Badge> : null}
                {n.isNew ? <Badge tone="acc">N</Badge> : null}
                {n.title}
              </>
            ),
            meta: n.date,
            body: n.body,
          }))}
        />
        <p className={oc.muted} style={{ textAlign: 'center' }}>
          더 보기
        </p>
      </Card>
    </>
  );
}
