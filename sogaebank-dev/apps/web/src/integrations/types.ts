// 외부 연동 인터페이스 (INT-0, DEV_DESIGN 13장, reference/rules/INTEGRATIONS.md 4장)
// 업무 코드는 이 모양만 보고 씁니다. 지금은 가짜 구현(fake/)만 있고, 업체 계약이 끝나면
// 같은 모양의 실제 구현을 붙입니다. 그러면 부르는 쪽 코드는 바꿀 필요가 없습니다.
// 금액은 모두 원 단위 정수입니다.

/** 웹훅 등에서 받는 HTTP 머리글. Fetch 의 Headers 나 일반 객체 둘 다 받습니다 */
export type HeaderBag = Headers | Record<string, string | string[] | undefined>;

// ───────────────────────── 결제(PG) ─────────────────────────

export type PaymentStatus = 'READY' | 'DONE' | 'PARTIAL_CANCELED' | 'CANCELED';

export interface PrepareInput {
  orderNo: string;
  amount: number;
  /** 결제창에 보여 줄 상품 이름 (선택) */
  items?: { name: string; amount: number; quantity?: number }[];
}

/** 결제창을 열 때 필요한 정보. 실제 PG 에 따라 paymentKey 는 결제 후 돌아오는 주소로 받을 수도 있습니다 */
export interface PreparedPayment {
  paymentKey: string;
  orderNo: string;
  amount: number;
  orderName: string;
  checkoutUrl: string;
}

export interface ConfirmInput {
  paymentKey: string;
  orderNo: string;
  amount: number;
}

export interface ApprovedPayment {
  paymentKey: string;
  orderNo: string;
  amount: number;
  status: PaymentStatus;
  method: string;
  approvedAt: Date;
}

export interface CancelInput {
  paymentKey: string;
  /** 빼면 남은 금액 전부 취소. 한 주문에 여러 판매자 상품이 있어 부분취소를 씁니다 */
  amount?: number;
  reason: string;
}

export interface CancelResult {
  paymentKey: string;
  /** 이번에 취소한 금액 */
  cancelledAmount: number;
  /** 지금까지 취소한 금액 합계 */
  totalCancelled: number;
  /** 더 취소할 수 있는 금액 */
  balanceAmount: number;
  status: PaymentStatus;
  cancelledAt: Date;
}

export interface PaymentWebhookEvent {
  eventId: string;
  type: 'PAYMENT_DONE' | 'PAYMENT_CANCELED' | 'PAYMENT_PARTIAL_CANCELED';
  paymentKey: string;
  orderNo: string;
  status: PaymentStatus;
  amount: number;
  balanceAmount: number;
}

export interface PaymentGateway {
  prepare(order: PrepareInput): Promise<PreparedPayment>;
  /** 승인. 금액은 PG 기록과 서버에서 다시 맞춰 보고, 다르면 AMOUNT_MISMATCH 오류 */
  confirm(input: ConfirmInput): Promise<ApprovedPayment>;
  /** 취소·부분취소. 남은 금액보다 많이 취소하면 CANCEL_AMOUNT_EXCEEDED 오류 */
  cancel(input: CancelInput): Promise<CancelResult>;
  /** 웹훅 서명(HMAC-SHA256) 확인. 원문 그대로(rawBody)를 넘겨야 합니다 */
  verifyWebhook(rawBody: string, headers: HeaderBag): boolean;
  /** 서명 확인이 끝난 원문을 사건 정보로 바꿉니다. 모양이 틀리면 오류 */
  parseWebhook(rawBody: string): PaymentWebhookEvent;
}

// ───────────────────────── 휴대폰 본인확인 ─────────────────────────

export interface IdentityStartInput {
  name: string;
  phone: string;
  /** YYYYMMDD */
  birth: string;
}

export interface IdentityResult {
  /** 연계정보: 업체가 달라도 같은 사람이면 같은 값 (88자). 중복 가입 확인에 씁니다 */
  ci: string;
  /** 중복가입확인정보 (64자) */
  di: string;
  name: string;
  /** 숫자만 (예: 01012345678) */
  phone: string;
  birth: string;
  isAdult: boolean;
}

export interface IdentityVerifier {
  /** 인증 문자 발송 */
  start(input: IdentityStartInput): Promise<{ requestId: string; expiresAt: Date }>;
  /** 받은 번호 확인. 틀리면 IDENTITY_CODE_MISMATCH 오류 */
  result(requestId: string, code: string): Promise<IdentityResult>;
}

// ───────────────────────── 알림톡·문자 ─────────────────────────

export type MessageChannel = 'ALIMTALK' | 'SMS';
/** SENT: 요청한 채널로 보냄, FALLBACK: 알림톡 실패 → 문자로 대체 발송, FAILED: 모두 실패 */
export type MessageStatus = 'SENT' | 'FALLBACK' | 'FAILED';

export interface MessageInput {
  to: string;
  /** 알림톡 템플릿 코드 (예: ORDER_PAID) */
  template: string;
  vars: Record<string, string | number>;
  channel: MessageChannel;
}

/** 수당 규정 변경 통지처럼 법적으로 보관해야 하는 발송 결과(성공·실패·시각)를 모두 담습니다 */
export interface MessageResult {
  messageId: string;
  status: MessageStatus;
  /** 실제로 보낸 채널 (FAILED 면 마지막으로 시도한 채널) */
  channel: MessageChannel;
  sentAt: Date;
  /** 실패 이유 (대체 발송이면 알림톡 실패 이유) */
  error?: string;
}

export interface MessageSender {
  /** 실패해도 예외를 던지지 않고 status 로 알려 줍니다(결과를 기록해야 하므로). 입력이 틀리면 오류 */
  send(input: MessageInput): Promise<MessageResult>;
}

// ───────────────────────── 공제조합 ─────────────────────────

export interface MutualAidIssueInput {
  orderNo: string;
  amount: number;
  buyer: { name: string; phone: string };
}

export interface MutualAid {
  /** 공제번호 발급. 실패하면 MUTUAL_AID_FAILED 오류(retryable). 같은 주문번호로 다시 부르면 같은 번호 */
  issue(input: MutualAidIssueInput): Promise<{ mutualAidNo: string; issuedAt: Date }>;
  /** 해지 요청. 이미 해지된 번호면 그대로 성공 */
  cancel(mutualAidNo: string): Promise<{ mutualAidNo: string; cancelledAt: Date }>;
}

// ───────────────────────── 계좌 실명확인 + 대량 이체 ─────────────────────────

export interface AccountInput {
  bank: string;
  accountNo: string;
  holderName: string;
}

export interface AccountCheck {
  ok: boolean;
  /** 은행에 등록된 예금주 이름 (계좌가 없으면 빈 문자열) */
  holderName: string;
  reason?: string;
}

export interface TransferItem {
  /** 우리 쪽 지급 건 번호. 같은 id 는 두 번 이체하지 않습니다(재시도 안전) */
  id: string;
  bank: string;
  accountNo: string;
  holder: string;
  amount: number;
}

export interface TransferResult {
  id: string;
  status: 'PAID' | 'FAILED';
  /** 실패 이유 (예: 계좌 오류). 실패 건은 다음 회차로 넘깁니다 */
  reason?: string;
  transferredAt?: Date;
}

export interface Banking {
  verifyAccount(input: AccountInput): Promise<AccountCheck>;
  /** 한 건이 실패해도 나머지는 진행하고, 건별 결과를 돌려줍니다 */
  transferBatch(items: TransferItem[]): Promise<{ batchId: string; results: TransferResult[] }>;
}

// ───────────────────────── 앱 푸시 (FCM·APNs) ─────────────────────────

export interface PushInput {
  token: string;
  title: string;
  body: string;
  link?: string;
}

export interface PushSender {
  /** invalidToken 이 true 면 앱이 지워졌거나 토큰이 바뀐 것이므로 저장된 토큰을 지웁니다 */
  send(input: PushInput): Promise<{ ok: boolean; invalidToken?: boolean }>;
}

// ───────────────────────── 묶음 ─────────────────────────

export interface Integrations {
  mode: 'fake' | 'real';
  payment: PaymentGateway;
  identity: IdentityVerifier;
  message: MessageSender;
  mutualAid: MutualAid;
  banking: Banking;
  push: PushSender;
}
