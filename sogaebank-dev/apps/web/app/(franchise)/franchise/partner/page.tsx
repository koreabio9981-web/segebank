import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Bars, Cols, PageHead, SampleNote, Stats, Table, num, won } from '@/ui/kit';
import { Card } from '@/ui/Card';
import { Button, ButtonLink } from '@/ui/Button';
import { BtnRow, Checklist, Help, Notice, frCx as f } from '@/ui/franchise/parts';
import { PARTNER as P } from '@/mock/franchise';

export const metadata: Metadata = { title: '업체 관리자 홈' };

const MENU = ['상품', '카테고리', '주문', '회원', '공지', '문의', '운영 설정', 'PG 설정', '디자인', '도메인', '이용료 청구서'];

export default function FrPartnerHome() {
  const required = P.checklist.filter((c) => !c.optional && !c.label.includes('(선택)'));
  const left = required.filter((c) => !c.done).length;
  return (
    <>
      <SampleNote screen="C-01" />
      <PageHead
        title={`${P.name} 관리자 홈`}
        desc={
          <>
            상태 <Badge tone="ok">{P.status}</Badge> · 하위 주소 healthplus.sogaebank.com · 자기 도메인 healthplus.example.com
          </>
        }
        actions={
          <ButtonLink href="/franchise/store/c" variant="ghost">
            내 쇼핑몰 보기
          </ButtonLink>
        }
      />
      <Notice tone="warn">
        <p>
          이 화면은 소개뱅크 관리자 화면과 같은 구성이며, <b>{P.name} 데이터만</b> 보입니다. 결제·정산은 {P.name} 자체 PG 계약으로
          처리됩니다.
        </p>
      </Notice>
      <Stats
        items={[
          { label: '오늘 주문', value: `${num(P.stats.orders)}건`, tone: 'pri' },
          { label: '오늘 매출', value: won(P.stats.sales) },
          { label: '신규 회원', value: `${num(P.stats.members)}명` },
          { label: '답변 대기 문의', value: `${num(P.stats.qna)}건`, tone: 'bad' },
        ]}
      />
      <Cols>
        <Card
          title={
            <>
              오픈 전 체크리스트 (본사 점검){' '}
              {left ? <Badge tone="warn">필수 {left}개 남음</Badge> : <Badge tone="ok">점검 통과 · 2026-08-29</Badge>}
            </>
          }
        >
          <Checklist items={P.checklist} />
          {P.status === '오픈준비' ? (
            <BtnRow>
              <Button disabled={left > 0}>본사 점검 요청</Button>
            </BtnRow>
          ) : null}
          <Help>
            오픈 준비 상태에서는 필수 4개(사업자·PG·약관·연락처)가 모두 끝나면 [본사 점검 요청] 버튼이 생깁니다. 이 업체는 점검을 통과해
            운영 중이며, 항목을 누르면 해당 설정 화면으로 갑니다.
          </Help>
        </Card>
        <Card title="최근 6일 매출">
          <Bars data={P.weekly} format={won} />
          <Help>주문 완료 기준 · 취소·반품 제외 (예시)</Help>
        </Card>
      </Cols>
      <Cols>
        <Card title="업체 관리자 메뉴">
          <div className={f.inlineBtns}>
            {MENU.map((m) =>
              m === '운영 설정' || m === 'PG 설정' ? (
                <ButtonLink key={m} href="/franchise/partner/settings" variant="ghost" className={f.small}>
                  {m}
                </ButtonLink>
              ) : (
                <span key={m}>
                  <Badge>{m}</Badge>
                </span>
              ),
            )}
          </div>
          <Help>
            상품·주문·회원 화면은 소개뱅크 관리자 화면과 같은 구성입니다(시안은 <Link href="/admin">관리자 시안</Link>을 참고).
          </Help>
        </Card>
        <Card title="본사 접속 기록">
          <Table
            cols={[
              { key: 'at', label: '일시' },
              { key: 'who', label: '접속자' },
              { key: 'purpose', label: '목적' },
              { key: 'mins', label: '시간' },
            ]}
            rows={P.visits}
            empty="본사 접속 기록이 없습니다"
          />
          <Help>본사 최고관리자가 들어오면 자동으로 기록되며, PG 비밀 키는 본사도 볼 수 없습니다.</Help>
        </Card>
      </Cols>
    </>
  );
}
