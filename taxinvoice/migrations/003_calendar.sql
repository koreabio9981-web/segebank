-- 일정(캘린더) 관리
-- calendar_events   : 일정. 자동 생성(발급 기한·인증서 만료·부가세 신고) + 직접 등록(CUSTOM)
-- calendar_holidays : 공휴일 (기한이 토·일·공휴일이면 다음 영업일로 미룰 때 사용)
-- calendar_feeds    : 구글·아웃룩 캘린더 구독 주소용 토큰 (원문은 저장하지 않고 해시만 저장)

CREATE TABLE IF NOT EXISTS calendar_events (
  id          BIGSERIAL PRIMARY KEY,
  issuer_id   BIGINT       REFERENCES issuers(id),   -- NULL = 회사 전체 일정(관리자만)
  category    VARCHAR(20)  NOT NULL
              CHECK (category IN ('INVOICE_DEADLINE', 'CERT_EXPIRY', 'VAT_FILING', 'CUSTOM')),
  title       VARCHAR(200) NOT NULL,
  description TEXT,
  start_date  DATE         NOT NULL,
  start_time  TIME,                                   -- NULL = 하루 종일
  end_date    DATE,
  end_time    TIME,
  remind_days SMALLINT     NOT NULL DEFAULT 3 CHECK (remind_days BETWEEN 0 AND 90),
  status      VARCHAR(10)  NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DONE', 'CANCELED')),
  auto_key    VARCHAR(100) UNIQUE,                    -- 자동 일정의 출처(예: invoice:12). 직접 등록은 NULL
  invoice_id  BIGINT       REFERENCES tax_invoices(id),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT calendar_end_after_start CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT calendar_end_time_needs_start CHECK (end_time IS NULL OR start_time IS NOT NULL),
  CONSTRAINT calendar_same_day_time_order CHECK (end_date IS NOT NULL OR end_time IS NULL OR end_time > start_time),
  CONSTRAINT calendar_auto_or_custom CHECK ((auto_key IS NULL) = (category = 'CUSTOM'))
);

CREATE INDEX IF NOT EXISTS calendar_events_date ON calendar_events (start_date);
CREATE INDEX IF NOT EXISTS calendar_events_issuer_date ON calendar_events (issuer_id, start_date);

CREATE TABLE IF NOT EXISTS calendar_holidays (
  holiday DATE         PRIMARY KEY,
  name    VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS calendar_feeds (
  id         BIGSERIAL PRIMARY KEY,
  token_hash CHAR(64)    NOT NULL UNIQUE,             -- SHA-256(토큰)
  issuer_id  BIGINT      REFERENCES issuers(id),      -- NULL = 전체 일정(관리자용)
  label      VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);
