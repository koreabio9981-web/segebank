-- 수정세금계산서 지원
-- modify_code : 수정 사유 코드 (국세청 기준)
--   1 기재사항 착오·정정   2 공급가액 변동   3 환입
--   4 계약의 해제          5 내국신용장 사후개설(미지원)   6 착오에 의한 이중발급
-- 수정세금계산서는 금액이 음수(-)일 수 있으므로 기존 0 이상 제약을 바꿈

ALTER TABLE tax_invoices DROP CONSTRAINT IF EXISTS tax_invoices_supply_cost_check;
ALTER TABLE tax_invoices DROP CONSTRAINT IF EXISTS tax_invoices_tax_check;

ALTER TABLE tax_invoices
  ADD COLUMN IF NOT EXISTS modify_code         SMALLINT CHECK (modify_code BETWEEN 1 AND 6),
  ADD COLUMN IF NOT EXISTS org_invoice_id      BIGINT REFERENCES tax_invoices(id),
  ADD COLUMN IF NOT EXISTS org_nts_confirm_num VARCHAR(24);

ALTER TABLE tax_invoices
  -- 수정 건은 원본과 원본 승인번호가 반드시 있어야 함
  ADD CONSTRAINT modified_requires_original CHECK (
    (modify_code IS NULL AND org_invoice_id IS NULL AND org_nts_confirm_num IS NULL)
    OR (modify_code IS NOT NULL AND org_invoice_id IS NOT NULL AND org_nts_confirm_num IS NOT NULL)),
  -- 일반 세금계산서는 음수 불가
  ADD CONSTRAINT normal_invoice_non_negative CHECK (
    modify_code IS NOT NULL OR (supply_cost >= 0 AND tax >= 0));

CREATE INDEX IF NOT EXISTS tax_invoices_org ON tax_invoices (org_invoice_id);
