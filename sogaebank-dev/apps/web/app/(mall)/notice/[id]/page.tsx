import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MOCK_NOTICES } from '@/mock/mall';
import { Card } from '@/ui/Card';
import { SampleNote } from '@/ui/kit';
import { BackLink, os } from '@/ui/mall/OrderParts';

type Props = { params: Promise<{ id: string }> };

const find = (id: string) => MOCK_NOTICES.find((n) => String(n.id) === id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = find((await params).id);
  return { title: n ? n.title : '공지사항' };
}

// MALL-09 고객센터 · 공지 본문 (시안: 예시 데이터). 누구나
export default async function NoticePage({ params }: Props) {
  const n = find((await params).id);
  if (!n) notFound();
  const sorted = [...MOCK_NOTICES].sort((a, b) => b.date.localeCompare(a.date));
  const i = sorted.findIndex((x) => x.id === n.id);
  const newer = sorted[i - 1];
  const older = sorted[i + 1];
  return (
    <div className={os.page}>
      <SampleNote screen="MALL-09" />
      <BackLink href="/notice">공지사항</BackLink>
      <Card>
        <h1 style={{ fontSize: 20, marginBottom: 4 }}>{n.title}</h1>
        <p className={os.meta} style={{ marginBottom: 16 }}>
          <time dateTime={n.date}>{n.date}</time> · 소개뱅크
        </p>
        <div className={os.article}>
          {n.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </Card>
      <Card>
        <ul className={os.list}>
          {newer ? (
            <li>
              <Link href={`/notice/${newer.id}`}>
                <span>
                  <span className={os.meta}>다음 글 </span>
                  {newer.title}
                </span>
                <time dateTime={newer.date}>{newer.date}</time>
              </Link>
            </li>
          ) : null}
          {older ? (
            <li>
              <Link href={`/notice/${older.id}`}>
                <span>
                  <span className={os.meta}>이전 글 </span>
                  {older.title}
                </span>
                <time dateTime={older.date}>{older.date}</time>
              </Link>
            </li>
          ) : null}
        </ul>
      </Card>
    </div>
  );
}
