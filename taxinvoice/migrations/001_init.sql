-- 전자세금계산서 발급 테이블 (PostgreSQL 13 이상)
-- issuers        : 공급자(세금계산서를 발급하는 사업자). 자사(SELF) + 고객사(CUSTOMER)
-- tax_invoices   : 세금계산서 1건
-- tax_invoice_items : 품목(최대 99줄)
-- tax_invoice_events: 상태 변경·오류 기록 (세무 대응용, 삭제 금지)

CREATE TABLE IF NOT EXISTS issuers (
  id                 BIGSERIAL PRIMARY KEY,
  issuer_type        VARCHAR(10)  NOT NULL CHECK (issuer_type IN ('SELF', 'CUSTOMER')),
  corp_num           CHAR(10)     NOT NULL UNIQUE,      -- 사업자번호 숫자 10자리
  corp_name          VARCHAR(200) NOT NULL,
  ceo_name           VARCHAR(100) NOT NULL,
  addr               VARCHAR(300),
  biz_type           VARCHAR(100),                      -- 업태
  biz_class          VARCHAR(100),                      -- 종목
  contact_name       VARCHAR(100),
  contact_email      VARCHAR(100),
  contact_tel        VARCHAR(30),
  provider_user_id   VARCHAR(50),                       -- 팝빌 회원 아이디
  provider_joined_at TIMESTAMPTZ,                       -- 팝빌 연동회원 가입 시각
  cert_expires_at    TIMESTAMPTZ,                       -- 공동인증서 만료일 (만료 전 알림용)
  consent_at         TIMESTAMPTZ,                       -- 고객사 대리 발급 동의 시각
  consent_ip         VARCHAR(45),
  is_active          BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
  -- 고객사는 동의 기록 없이 대리 발급할 수 없음
  CONSTRAINT customer_requires_consent CHECK (issuer_type = 'SELF' OR consent_at IS NOT NULL)
);

-- 자사(SELF)는 1개만 허용
CREATE UNIQUE INDEX IF NOT EXISTS issuers_single_self ON issuers (issuer_type) WHERE issuer_type = 'SELF';

CREATE TABLE IF NOT EXISTS tax_invoices (
  id               BIGSERIAL PRIMARY KEY,
  issuer_id        BIGINT       NOT NULL REFERENCES issuers(id),
  source_ref       VARCHAR(100) NOT NULL,               -- 원천 문서(주문번호 등). 중복 발급 방지 키
  mgt_key          VARCHAR(24)  NOT NULL,               -- 팝빌 문서번호 (공급자별 중복 불가)
  write_date       CHAR(8)      NOT NULL,               -- 작성일자 YYYYMMDD
  purpose_type     VARCHAR(4)   NOT NULL CHECK (purpose_type IN ('영수', '청구')),
  tax_type         VARCHAR(4)   NOT NULL DEFAULT '과세' CHECK (tax_type IN ('과세', '영세', '면세')),
  buyer_type       VARCHAR(4)   NOT NULL DEFAULT '사업자' CHECK (buyer_type IN ('사업자', '개인', '외국인')),
  buyer_corp_num   VARCHAR(13)  NOT NULL,
  buyer_corp_name  VARCHAR(200) NOT NULL,
  buyer_ceo_name   VARCHAR(100) NOT NULL,
  buyer_addr       VARCHAR(300),
  buyer_email      VARCHAR(100),
  supply_cost      BIGINT       NOT NULL CHECK (supply_cost >= 0),   -- 공급가액 합계(원)
  tax              BIGINT       NOT NULL CHECK (tax >= 0),           -- 세액 합계(원)
  total_amount     BIGINT       GENERATED ALWAYS AS (supply_cost + tax) STORED,
  remark           VARCHAR(150),
  status           VARCHAR(12)  NOT NULL DEFAULT 'DRAFT'
                   CHECK (status IN ('DRAFT', 'ISSUING', 'ISSUED', 'NTS_SENT', 'NTS_FAILED', 'FAILED', 'CANCELED')),
  nts_confirm_num  VARCHAR(24),                         -- 국세청 승인번호
  issued_at        TIMESTAMPTZ,
  last_error       TEXT,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE (issuer_id, source_ref),
  UNIQUE (issuer_id, mgt_key)
);

CREATE INDEX IF NOT EXISTS tax_invoices_status ON tax_invoices (status, write_date);

CREATE TABLE IF NOT EXISTS tax_invoice_items (
  id              BIGSERIAL PRIMARY KEY,
  invoice_id      BIGINT       NOT NULL REFERENCES tax_invoices(id) ON DELETE CASCADE,
  serial_num      SMALLINT     NOT NULL CHECK (serial_num BETWEEN 1 AND 99),
  purchase_date   CHAR(8)      NOT NULL,
  item_name       VARCHAR(100) NOT NULL,
  spec            VARCHAR(100),
  qty             NUMERIC(14,2),
  unit_cost       BIGINT,
  supply_cost     BIGINT       NOT NULL,
  tax             BIGINT       NOT NULL,
  UNIQUE (invoice_id, serial_num)
);

CREATE TABLE IF NOT EXISTS tax_invoice_events (
  id          BIGSERIAL PRIMARY KEY,
  invoice_id  BIGINT      NOT NULL REFERENCES tax_invoices(id),
  from_status VARCHAR(12),
  to_status   VARCHAR(12) NOT NULL,
  message     TEXT,
  payload     JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tax_invoice_events_invoice ON tax_invoice_events (invoice_id, created_at);
