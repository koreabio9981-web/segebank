import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Button } from '@/ui/Button';
import { Badge, PageHead, SampleNote, Table } from '@/ui/kit';
import { Accordion, BonusDisclaimer, oc } from '@/ui/office/parts';

export const metadata: Metadata = { title: '수당 기준서 보기' };

const SUMMARY = [
  { item: '직추천 수당', desc: '직추천 판매원 구매 확정 PV × 10%', clause: '제7조' },
  { item: '바이너리 매칭', desc: '소실적 × 5%, 월 500만 원 상한, 이월 6개월', clause: '제8조' },
  { item: '롤업 수당', desc: '1~10대 각 1% (직급별 3~10대 개방, 자격 없는 상위자는 건너뜀)', clause: '제9조' },
  { item: '직급 보너스', desc: '회사 전체 전날 PV × 3%, 골드 이상 지분대로', clause: '제10조' },
  { item: '정산', desc: '매일 새벽(00:30, 전날 구매 확정분), 90% 출금 가능 · 10% 정산 대기', clause: '제11조 ②' },
  { item: '월말 확정', desc: '그달 지급률 33% 이하면 다음 달 3일 해제, 초과 시 조정. 연간 총액은 35% 이하', clause: '제11조 ①③' },
  { item: '수당 자격', desc: '직전 30일 본인 구매 + 개인몰 소비자 회원 구매 10만 PV 이상', clause: '제5조' },
  { item: '출금', desc: '1만 원 이상·1천 원 단위 신청, 원천징수 3.3%, 매월 말일 22시 잔액 자동 출금(소멸 없음)', clause: '제12조' },
];

export default function RulesPage() {
  return (
    <>
      <SampleNote screen="OFF-12" />
      <PageHead title="수당 기준서 보기" desc="현재 적용 중인 후원수당 기준과 예정된 변경을 공개합니다." />
      <BonusDisclaimer />
      <Card
        title={
          <>
            후원수당 산정 및 지급 기준 v1.0 <Badge tone="ok">적용중</Badge>
            <span className={oc.accMeta}>2026-12-04 개정 적용</span>
          </>
        }
      >
        <Table
          rows={SUMMARY}
          cols={[
            { key: 'item', label: '항목', render: (r) => <b>{r.item}</b> },
            { key: 'desc', label: '내용' },
            { key: 'clause', label: '조항' },
          ]}
        />
        <div style={{ marginTop: 12 }}>
          <Button variant="ghost">기준서 전문 보기</Button>
        </div>
      </Card>
      <Card title="변경 예정">
        <Table
          rows={[
            {
              clause: '제10조 직급 보너스',
              now: '골드 1 · 플래티넘 2 · 다이아몬드 4 지분',
              next: '골드 1 · 플래티넘 3 · 다이아몬드 5 지분',
            },
          ]}
          cols={[
            { key: 'clause', label: '조항' },
            { key: 'now', label: '현재' },
            { key: 'next', label: '변경 후 (2027-03-01 적용)' },
          ]}
        />
        <p className={oc.muted}>통지일 2026-12-01 · 기준을 바꿀 때는 적용 3개월 전에 알려 드립니다(제17조).</p>
      </Card>
      <Card title="이전 버전">
        <Accordion
          items={[
            {
              key: 'v09',
              title: (
                <>
                  v0.9 <Badge>이력</Badge>
                </>
              ),
              meta: '2026-09-01 ~ 2026-12-03',
              body: '개인몰 소비자 회원 매출을 수당 자격 PV에 포함하기 전 버전입니다.',
            },
          ]}
        />
      </Card>
    </>
  );
}
