'use client';
// 상품 등록(SEL-05) 가격 칸 + PV 자동 계산 미리보기. 저장 값은 서버가 다시 계산합니다.
import { useId, useState } from 'react';
import { pvOf, type SaleMode } from '@sogaebank/bonus-engine';
import { cx, Field, FormGrid, num, won } from '@/ui/kit';
import s from './seller.module.css';

const MODES: { value: Exclude<SaleMode, 'DIRECT'>; label: string }[] = [
  { value: 'CONSIGN', label: '위탁 판매' },
  { value: 'MARKET', label: '중개(오픈마켓)' },
];

export function PricePvPreview({
  initialPrice,
  initialSupply,
  initialMode,
  priceCap,
  commissionRate,
  freeShipOver,
  shipFee,
}: {
  initialPrice: number;
  initialSupply: number;
  initialMode: Exclude<SaleMode, 'DIRECT'>;
  priceCap: number;
  commissionRate: number;
  freeShipOver: number;
  shipFee: number;
}) {
  const id = useId();
  const [priceText, setPriceText] = useState(String(initialPrice));
  const [supplyText, setSupplyText] = useState(String(initialSupply));
  const [mode, setMode] = useState(initialMode);

  const digits = priceText.replace(/[,\s]/g, '');
  const valid = /^\d+$/.test(digits);
  const price = valid ? Number(digits) : 0;
  const overCap = price > priceCap;
  const pv = valid && price > 0 ? pvOf(price, mode) : 0;
  const supply = Number(supplyText.replace(/[,\s]/g, '')) || 0;
  const supplyErr = supply > price && price > 0;
  const fee = Math.floor((price * commissionRate) / 100);

  return (
    <>
      <FormGrid>
        <Field label="판매가 (원, 부가세 포함) *" help={`판매가 상한 ${won(priceCap)} (관리자 지정)`}>
          <input
            id={`${id}-price`}
            className={`${cx.input} ${!valid || overCap ? s.inputBad : ''}`}
            inputMode="numeric"
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
            aria-invalid={!valid || overCap}
            aria-describedby={`${id}-perr`}
          />
          <span id={`${id}-perr`} className={s.errText} aria-live="polite">
            {!valid
              ? '판매가는 숫자로만 입력해 주세요'
              : price === 0
                ? '판매가는 0보다 커야 합니다'
                : overCap
                  ? `판매가 상한 초과 (관리자 지정 ${won(priceCap)})`
                  : ''}
          </span>
        </Field>
        <Field label="공급가 (원)" help="판매자가 회사에 공급하는 가격(위탁). 판매가보다 높을 수 없습니다">
          <input
            className={`${cx.input} ${supplyErr ? s.inputBad : ''}`}
            inputMode="numeric"
            value={supplyText}
            onChange={(e) => setSupplyText(e.target.value)}
            aria-invalid={supplyErr}
          />
          {supplyErr ? <span className={s.errText}>공급가는 판매가보다 높을 수 없습니다</span> : null}
        </Field>
      </FormGrid>
      <Field label="판매 방식" help="판매 방식은 관리자가 판매자 단위로 정합니다. 시안에서는 PV 차이를 보려고 바꿀 수 있게 했습니다">
        <div className={s.radios} role="radiogroup" aria-label="판매 방식">
          {MODES.map((m) => (
            <label key={m.value} className={s.radio}>
              <input type="radio" name={`${id}-mode`} value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} />
              {m.label}
            </label>
          ))}
        </div>
      </Field>
      <div className={s.pvBox} aria-live="polite">
        <div>
          <span>PV (자동 계산)</span>
          <b className={pv === 0 ? s.zero : undefined}>{mode === 'MARKET' ? '없음' : `${num(pv)} PV`}</b>
        </div>
        <div>
          <span>판매 수수료 ({commissionRate}%)</span>
          <b>{won(fee)}</b>
        </div>
        <div>
          <span>배송비 (1개 주문 기준)</span>
          <b>{price >= freeShipOver ? '무료' : won(shipFee)}</b>
        </div>
      </div>
      <p className={s.pvNote}>
        {mode === 'MARKET'
          ? '중개 상품은 PV가 없고 포인트 결제가 되지 않습니다.'
          : 'PV = 판매가 ÷ 1.1 × 70% (원 단위 버림, 판매자 입력 불가). 실제 실적은 주문 때 할인 후 금액으로 다시 계산됩니다.'}
      </p>
    </>
  );
}
