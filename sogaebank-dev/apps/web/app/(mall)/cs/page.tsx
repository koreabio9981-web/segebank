import { redirect } from 'next/navigation';

// MALL-09 고객센터 첫 화면 = 공지사항 (탭: 공지사항 · 자주 묻는 질문)
export default function CsPage() {
  redirect('/notice');
}
