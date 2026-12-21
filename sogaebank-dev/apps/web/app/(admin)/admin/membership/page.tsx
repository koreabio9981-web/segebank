import type { Metadata } from 'next';
import { Card } from '@/ui/Card';
import { Badge, PageHead, SampleNote, Table, cx, num, won } from '@/ui/kit';
import { ConfirmBox, Notice, ax } from '@/ui/admin/AdminKit';
import { membershipLog, membershipPlans, membershipRows } from '@/mock/admin';

export const metadata: Metadata = { title: '유료회원 설정' };

/** 보너스 포인트 = 금액 × 비율 (원 미만 버림, 정수 연산) */
const bonusOf = (price: number, rate: number) => Math.floor((price * rate) / 100);

export default function MembershipPage() {
  return (
    <>
      <SampleNote screen="ADM-14" />
      <PageHead
        title="유료회원 설정"
        desc="포인트 충전형 유료회원의 금액·포인트·할인을 정합니다. 유료회원 결제는 쇼핑 포인트로 지급되며, 그 포인트로 몰 상품을 삽니다."
      />
      <Notice tone="warn" title="적용 원칙">
        금액·보너스·할인은 새 결제부터 적용하고 이미 결제한 회원에게 소급하지 않습니다. 직급·수당 자격에 영향을 주는 항목은 적용일 3개월
        이후로만 저장됩니다.
      </Notice>

      <Card title="플랜">
        <Table
          cols={[
            { key: 'name', label: '플랜', render: (r) => <b>{r.name}</b> },
            { key: 'price', label: '금액', align: 'num', render: (r) => (r.price ? won(r.price) : '무료') },
            { key: 'points', label: '지급 포인트', align: 'num', render: (r) => `${num(r.points)}P` },
            {
              key: 'bonus',
              label: '보너스 포인트',
              align: 'num',
              render: (r) => (r.bonusRate ? `${num(bonusOf(r.price, r.bonusRate))}P (${r.bonusRate}%)` : '-'),
            },
            { key: 'discount', label: '상품 할인', align: 'num', render: (r) => (r.discount ? `${r.discount}%` : '-') },
            { key: 'members', label: '회원 수', align: 'num', render: (r) => `${num(r.members)}명` },
          ]}
          rows={membershipPlans.map((p) => ({ ...p }))}
        />
        <p className={cx.muted}>
          운영 모드 1: 판매원 등록은 누구나 무료이고 충전은 선택입니다. 보너스 포인트는 지급한 달 말일에 소멸합니다.
        </p>
      </Card>

      <Card title="유료회원 (포인트 충전) 설정">
        <Table
          cols={[
            { key: 'item', label: '항목', render: (r) => <b>{r.item}</b> },
            { key: 'now', label: '현재 값', render: (r) => <span className={ax.strong}>{r.now}</span> },
            {
              key: 'next',
              label: '바꿀 값',
              render: (r) =>
                r.locked ? (
                  <Badge tone="bad">잠금</Badge>
                ) : (
                  <input className={ax.inlineInput} defaultValue={r.next} aria-label={`${r.item} 바꿀 값`} />
                ),
            },
            { key: 'apply', label: '적용' },
          ]}
          rows={membershipRows.map((r) => ({ ...r }))}
        />
        <p className={cx.muted}>
          보너스 비율은 기본 0%이며 10%를 넘기면 저장할 때 경고합니다. 원금보다 많이 돌려주는 것처럼 보이면 투자 상품으로 오해받을 수
          있습니다.
        </p>
        <ConfirmBox title="변경 저장" action="변경 저장" totp danger={false}>
          최고관리자 2단계 인증 후 저장됩니다. 새 결제부터 적용되며 변경 이력에 남습니다.
        </ConfirmBox>
      </Card>

      <Card title="변경 이력">
        <Table
          cols={[
            { key: 'at', label: '일시' },
            { key: 'item', label: '항목' },
            { key: 'change', label: '변경 전 → 후' },
            { key: 'by', label: '처리자' },
          ]}
          rows={membershipLog.map((l) => ({ ...l }))}
        />
      </Card>
    </>
  );
}
