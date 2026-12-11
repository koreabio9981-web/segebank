import type { Metadata } from 'next';
import Link from 'next/link';
import { MOCK_NOTICES } from '@/mock/mall';
import { Card } from '@/ui/Card';
import { Badge, PageHead, SampleNote } from '@/ui/kit';
import { CsContact, CsTabs } from '@/ui/mall/CsParts';
import { os } from '@/ui/mall/OrderParts';

export const metadata: Metadata = { title: '공지사항' };

// MALL-09 고객센터 · 공지사항 목록 (시안: 예시 데이터, 최신순). 누구나
export default function NoticeListPage() {
  const list = [...MOCK_NOTICES].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.date.localeCompare(a.date));
  return (
    <div className={os.page}>
      <SampleNote screen="MALL-09" />
      <PageHead title="고객센터" />
      <CsTabs active="공지사항" />
      <Card>
        {list.length ? (
          <ul className={os.list}>
            {list.map((n) => (
              <li key={n.id}>
                <Link href={`/notice/${n.id}`}>
                  <b>
                    {n.pinned ? (
                      <>
                        <Badge tone="acc">중요</Badge>{' '}
                      </>
                    ) : null}
                    {n.title}
                  </b>
                  <time dateTime={n.date}>{n.date}</time>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={os.help}>등록된 공지가 없습니다</p>
        )}
      </Card>
      <CsContact />
    </div>
  );
}
