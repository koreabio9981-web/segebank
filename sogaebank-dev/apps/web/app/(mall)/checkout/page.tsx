import type { Metadata } from 'next';
import { pointsForPayment } from '@sogaebank/bonus-engine';
import { DEFAULT_ADDRESS, MOCK_BUYER, MOCK_CART, MOCK_WALLET } from '@/mock/mall';
import { ButtonLink } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Field, FormGrid, Input, PageHead, SampleNote, num, won } from '@/ui/kit';
import { InfoBox, LineRow, SumList, os } from '@/ui/mall/OrderParts';
import { pointPlan, summarize } from '@/ui/mall/orderMath';
import { sampleCtx } from '../_sample/ctx';

export const metadata: Metadata = { title: '주문 · 결제', robots: { index: false } };

const METHODS = ['신용카드', '계좌이체', '간편결제', '무통장입금'];

// MALL-06 주문·결제 (시안: 예시 데이터, 결제는 동작하지 않음). 회원만
export default async function CheckoutPage() {
  const { features, viewer } = await sampleCtx('/checkout');
  const sum = summarize(MOCK_CART);
  const showEarnings = !!viewer?.distributor;
  const w = MOCK_WALLET;
  const plan = pointPlan({
    total: sum.total,
    pointable: sum.pointable,
    bonus: w.bonus + w.reward,
    charge: w.charge,
    earnings: showEarnings ? w.earnings : null,
  });
  const addr = DEFAULT_ADDRESS;

  return (
    <div className={os.page}>
      <SampleNote screen="MALL-06">결제 버튼은 동작하지 않습니다</SampleNote>
      <PageHead title="주문 · 결제" />
      <div className={os.layout}>
        <div>
          <Card title="주문하는 분">
            <p>
              <b>{viewer?.name ?? MOCK_BUYER.name}</b> · 회원 주문
            </p>
            <p className={os.help}>소개뱅크는 회원만 구매할 수 있습니다 (비회원 거래 불가).</p>
          </Card>

          <Card title="배송지">
            <InfoBox tone="pri">
              <p>
                <b>{addr.label}</b> (기본 배송지)
              </p>
              <p>
                {addr.name} · {addr.phone}
              </p>
              <p>
                ({addr.zip}) {addr.addr1} {addr.addr2}
              </p>
            </InfoBox>
            <FormGrid>
              <Field label="받는 분">
                <Input name="receiver" defaultValue={addr.name} autoComplete="name" />
              </Field>
              <Field label="연락처" help="010-1234-5678 형식">
                <Input name="phone" defaultValue={addr.phone} inputMode="tel" autoComplete="tel" />
              </Field>
            </FormGrid>
            <Field label="주소" help="주소 검색으로 우편번호를 고릅니다">
              <Input name="addr" defaultValue={`(${addr.zip}) ${addr.addr1} ${addr.addr2}`} />
            </Field>
            <Field label="배송 메모 (선택)">
              <Input name="memo" placeholder="문 앞에 놓아 주세요" maxLength={50} />
            </Field>
          </Card>

          <Card title={`주문 상품 ${sum.count}개`}>
            {sum.groups.map((g) => (
              <div key={g.seller}>
                <div className={os.groupHead}>
                  <b>{g.seller}</b>
                  <span className={os.meta}>배송비 {g.ship ? won(g.ship) : '무료'}</span>
                </div>
                {g.lines.map((l) => (
                  <LineRow key={l.productId} line={l}>
                    <div className={os.lineFoot}>
                      <span className={os.meta}>
                        {won(l.unit)} × {l.qty}
                      </span>
                      <span className={os.lineTotal}>{won(l.total)}</span>
                    </div>
                  </LineRow>
                ))}
              </div>
            ))}
            <p className={os.help}>중개 상품은 통신판매중개 상품으로, 판매자가 거래 당사자입니다.</p>
          </Card>

          <Card title="포인트 사용">
            <p className={os.help} style={{ marginTop: 0 }}>
              기본 사용 순서: 보너스·적립금 → 충전 포인트{showEarnings ? ' → 수당 포인트' : ''}. 중개 상품 금액({won(sum.marketplaceTotal)}
              )과 배송비에는 포인트를 쓸 수 없습니다.
            </p>
            <div className={os.ptRow}>
              <span>① 보너스·적립금 · 보유 {num(w.bonus + w.reward)}P</span>
              <b>{won(plan.bonus)}</b>
              <small>{w.bonusExpires.slice(5)} 소멸 예정이라 먼저 사용</small>
            </div>
            <div className={os.ptRow}>
              <span>② 충전 포인트 · 보유 {num(w.charge)}P</span>
              <b>{won(plan.charge)}</b>
              <small>유효기간 5년 · 환불 가능</small>
            </div>
            {showEarnings ? (
              <div className={os.ptRow}>
                <span>③ 수당 포인트 · 출금 가능 {num(w.earnings)}P</span>
                <b>{won(plan.earningsWon)}</b>
                <small>
                  원천징수 3.3% 포함 {num(plan.earningsPoints)}P 차감 (예: 10,000원 결제 = {num(pointsForPayment(10_000))}P)
                </small>
              </div>
            ) : null}
            <label className={os.check}>
              <input type="checkbox" name="maxPoints" defaultChecked />
              <span>포인트 최대 사용</span>
            </label>
            <SumList
              rows={[
                { label: '포인트 사용', value: won(plan.used), kind: 'minus' },
                { label: '나머지 결제', value: won(plan.rest) },
              ]}
            />
          </Card>

          <Card title="나머지 결제 수단">
            <div className={os.choices} role="radiogroup" aria-label="결제 수단">
              {METHODS.map((m, i) => (
                <label key={m} className={os.choice}>
                  <input type="radio" name="method" value={m} defaultChecked={i === 0} disabled={plan.rest === 0} />
                  {m}
                </label>
              ))}
            </div>
            <p className={os.help}>실제 결제는 결제대행사(PG) 연동 후 동작합니다. 무통장입금은 입금 확인 후 결제 완료됩니다.</p>
          </Card>

          <Card title="동의">
            <label className={os.check}>
              <input type="checkbox" name="agree" />
              <span>
                주문 내용(상품·판매자·결제 금액)을 확인했으며 결제에 동의합니다 <small>(필수)</small>
              </span>
            </label>
            <label className={os.check}>
              <input type="checkbox" name="agreeThird" />
              <span>
                개인정보 제3자 제공(판매자·택배사에 배송 정보 제공)에 동의합니다 <small>(필수)</small>
              </span>
            </label>
            <div className={os.cta}>
              <ButtonLink href="/order/done?no=O-26121101">{plan.rest > 0 ? `${won(plan.rest)} 결제하기` : '포인트로 결제하기'}</ButtonLink>
              <ButtonLink href="/cart" variant="ghost">
                장바구니로
              </ButtonLink>
            </div>
          </Card>
        </div>

        <aside className={os.aside}>
          <Card title="결제 금액">
            <SumList
              rows={[
                { label: '상품 합계', value: won(sum.itemsTotal) },
                { label: '배송비', value: won(sum.shipTotal) },
                { label: '포인트 사용', value: `−${won(plan.used)}`, kind: 'minus' },
                { label: '총 결제 금액', value: won(sum.total) },
                { label: '나머지 결제', value: won(plan.rest), kind: 'total' },
              ]}
            />
            {features.mlm ? <p className={os.help}>적립 예정 PV {num(sum.pv)} · 구매 확정 후 반영</p> : null}
          </Card>
        </aside>
      </div>
    </div>
  );
}
