-- 알림 메일 발송 기록: 같은 날 같은 대상에게 두 번 보내지 않기 위한 표
-- (서버를 재시작하거나 여러 대로 늘려도 하루 한 번만 발송)
CREATE TABLE IF NOT EXISTS notification_log (
  id         BIGSERIAL PRIMARY KEY,
  kind       VARCHAR(30)  NOT NULL,           -- daily_digest
  target     VARCHAR(100) NOT NULL,           -- admin 또는 issuer:<id>
  sent_date  DATE         NOT NULL,           -- 한국 날짜
  status     VARCHAR(10)  NOT NULL DEFAULT 'SENDING' CHECK (status IN ('SENDING', 'SENT', 'EMPTY', 'FAILED')),
  recipients TEXT,
  item_count INT,
  error      TEXT,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  UNIQUE (kind, target, sent_date)
);
