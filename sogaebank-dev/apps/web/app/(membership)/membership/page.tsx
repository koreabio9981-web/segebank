import type { Metadata } from 'next';
import { ButtonLink } from '@/ui/Button';
import { won, SampleNote } from '@/ui/kit';
import { Box, Hero, MPage, Note, Notice, P, PaidNotice, Rows, ms } from '@/ui/membership/parts';
import { PLAN, PLAN_COMPARE } from '@/mock/membership';

export const metadata: Metadata = { title: '유료회원 (포인트 충전)' };

export default function MembershipPage() {
  return (
    <MPage
      title="유료회원 (포인트 충전)"
      back="/mypage"
      wide
      foot={
        <ButtonLink href="/membership/charge" className={ms.full}>
          충전하기
        </ButtonLink>
      }
    >
      <SampleNote screen="ACC-12" />
      <div className={ms.split}>
        <div>
          <Hero
            label="유료회원 결제 금액"
            value={won(PLAN.price)}
            sub={
              <>
                → 충전 포인트 {P(PLAN.chargePoints)} + 보너스 {P(PLAN.bonusPoints)}
                <br />
                (보너스 {PLAN.bonusRatePct}%는 관리자 설정 예시, 기본값 0%)
              </>
            }
          />
          <PaidNotice />
          <Box title="일반 회원과 비교">
            <table className={ms.cmp}>
              <thead>
                <tr>
                  <th scope="col">항목</th>
                  <th scope="col">일반 회원</th>
                  <th scope="col">유료회원</th>
                </tr>
              </thead>
              <tbody>
                {PLAN_COMPARE.map((r) => (
                  <tr key={r.item} className={r.strong ? ms.cmpStrong : undefined}>
                    <th scope="row">{r.item}</th>
                    <td>{r.basic}</td>
                    <td>{r.paid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Box>
          <Box title="혜택">
            <Rows
              rows={[
                { k: '포인트로 상품 구매', v: '1P = 1원' },
                { k: '유료회원 할인', v: `소개뱅크 판매 상품 ${PLAN.memberDiscountPct}%` },
                { k: '충전 포인트 유효기간', v: `${PLAN.chargeValidYears}년` },
              ]}
            />
          </Box>
        </div>
        <div>
          <Box title="꼭 알아 두세요">
            <Rows
              rows={[
                { k: '충전만으로 실적·수당', v: '없음', tone: 'bad' },
                { k: '실적(PV) 생기는 때', v: '포인트로 산 상품 구매 확정 시' },
                { k: '판매원 등록', v: '충전과 상관없이 무료' },
                { k: '보너스 포인트', v: '환불 불가 · 지급한 달 말일 소멸' },
                { k: '회원끼리 포인트 보내기', v: '불가' },
              ]}
            />
          </Box>
          <Box title="환불 규칙">
            <Rows
              rows={[
                { k: `${PLAN.refundDays}일 이내 · 사용 안 함`, v: '전액 환불' },
                { k: '일부 사용 후', v: '남은 충전 포인트 환불' },
                { k: '탈퇴', v: '남은 충전 포인트 환불 후 탈퇴' },
              ]}
            />
          </Box>
          <Notice tone="warn">1인 충전 한도: {PLAN.limitText}(관리자 설정). 간편결제·상품권·포인트로는 충전할 수 없습니다.</Notice>
          <Note>금액·보너스율·할인율은 관리자가 바꿀 수 있으며, 이미 결제한 회원에게는 소급하지 않습니다.</Note>
          <Note>포인트는 &apos;포인트 결제 가능&apos; 표시가 있는 상품(소개뱅크 판매 상품)에만 쓸 수 있습니다.</Note>
        </div>
      </div>
    </MPage>
  );
}
