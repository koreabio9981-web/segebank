import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Badge, Empty, PageHead, SampleNote } from '@/ui/kit';
import { sx } from '@/ui/seller';
import { notices } from '@/mock/seller';

export const metadata: Metadata = { title: '판매자 공지' };

export default function SellerNotice() {
  const list = [...notices].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.date.localeCompare(a.date));
  return (
    <>
      <SampleNote screen="SEL-11" />
      <PageHead title="판매자 공지" desc="정산 일정, 양식 변경, 약관 변경 등 관리자가 판매자에게 알리는 공지입니다." />
      <Card>
        {list.length === 0 ? <Empty title="등록된 공지가 없습니다" /> : null}
        {list.map((n) => (
          <details key={n.id} className={sx.fold} open={n.pinned}>
            <summary>
              {n.pinned ? <Badge tone="bad">중요</Badge> : null}
              {n.isNew ? <Badge tone="acc">N</Badge> : null}
              <span className={sx.foldTitle}>{n.title}</span>
              <span className={sx.muted}>{n.date}</span>
            </summary>
            <div className={sx.foldBody}>
              <p>{n.body}</p>
            </div>
          </details>
        ))}
      </Card>
    </>
  );
}
