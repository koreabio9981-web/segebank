/* 고객센터(MALL-09) 공통: 공지 · 자주 묻는 질문 · 1:1 문의 탭과 연락처 상자. 서버 컴포넌트 */
import Link from 'next/link';
import { Card } from '../Card';
import { Tabs } from '../kit';
import s from './order.module.css';

export function CsTabs({ active }: { active: '공지사항' | '자주 묻는 질문' }) {
  return (
    <Tabs
      items={[
        { label: '공지사항', href: '/notice' },
        { label: '자주 묻는 질문', href: '/faq' },
      ]}
      active={active}
    />
  );
}

export function CsContact() {
  return (
    <Card title="문의 창구">
      <p>
        고객센터 <a href="tel:0000-0000">0000-0000</a> (예시) · 평일 10:00~17:00
      </p>
      <p className={s.help}>결제·배송·교환·환불은 소개뱅크 고객센터가 함께 안내합니다.</p>
      <div className={s.ctaRow}>
        <Link href="/mypage/qna" className={`${s.small} ${s.smallPri}`} style={{ minHeight: 44 }}>
          1:1 문의하기
        </Link>
      </div>
    </Card>
  );
}
