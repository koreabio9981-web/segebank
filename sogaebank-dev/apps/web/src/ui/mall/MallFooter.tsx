/* 몰 바닥글: 사업자 정보(전자상거래법 표시 의무 항목) — 지금은 모두 예시 값 */
import Link from 'next/link';
import s from './mall.module.css';

const BIZ: [string, string][] = [
  ['상호', '(주)소개뱅크'],
  ['대표자', '홍길동'],
  ['사업자등록번호', '000-00-00000'],
  ['통신판매업 신고번호', '제0000-서울00-0000호'],
  ['다단계판매업 등록번호', '제000-00-00000호'],
  ['주소', '서울특별시 ○○구 ○○로 00'],
  ['고객센터', '0000-0000 (평일 10:00~17:00)'],
  ['개인정보 보호책임자', '홍길동'],
];

export function MallFooter({ mlm = false }: { mlm?: boolean }) {
  return (
    <footer className={s.ft}>
      <div className={s.ftIn}>
        <p className={s.ftBrand}>
          소개뱅크 <span>몰</span>
        </p>
        <nav className={s.ftNote} aria-label="고객센터">
          <Link href="/notice">공지사항</Link> · <Link href="/faq">자주 묻는 질문</Link> · <Link href="/mypage/qna">1:1 문의</Link>
        </nav>
        <p className={s.example}>아래 사업자 정보는 예시입니다. 실제 정보로 바뀝니다.</p>
        <dl className={s.biz}>
          {BIZ.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                {v} <span className={s.ex}>(예시)</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className={s.ftNote}>입점 판매자 상품의 경우 판매자 정보는 각 상품 페이지에 표시됩니다.(전자상거래법)</p>
        <section className={s.dev} aria-label="개발용 링크">
          <span>개발용</span>
          <a href="/api/health">/api/health</a>
          {mlm ? <a href="/api/demo/pv?price=990000">/api/demo/pv?price=990000</a> : null}
        </section>
      </div>
    </footer>
  );
}
