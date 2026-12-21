// 외부 연동 진입점: 업무 코드는 getIntegrations() 로만 연동을 꺼내 씁니다 (DEV_DESIGN 13장)
// INTEGRATIONS_MODE: 'fake'(운영이 아니면 기본값) | 'real'(운영 기본값)
// 운영(NODE_ENV=production)에서 'fake' 를 고르면 바로 오류를 내서, 가짜 결제·가짜 이체가 운영에서 돌지 않게 합니다.
import { createFakeIntegrations, type FakeIntegrations } from './fake';
import type { Integrations } from './types';

export type * from './types';
export { IntegrationError, mask } from './common';

type Env = Record<string, string | undefined>;

let cached: { key: string; value: Integrations } | null = null;

/**
 * 실제 운영 서버인지: APP_ENV(local|staging|production)로 판단합니다.
 * APP_ENV 가 없으면 NODE_ENV=production 을 운영으로 봅니다(안전한 기본값).
 * Docker 로컬·staging 은 빌드가 production 이어도 APP_ENV=local/staging 으로 가짜 연동을 쓸 수 있습니다.
 */
export function isProductionSite(env: Env = process.env): boolean {
  const app = env.APP_ENV?.trim();
  if (app) {
    if (app !== 'local' && app !== 'staging' && app !== 'production')
      throw new Error(`APP_ENV 는 local / staging / production 중 하나여야 합니다 (지금: '${app}')`);
    return app === 'production';
  }
  return env.NODE_ENV === 'production';
}

export function integrationsMode(env: Env = process.env): 'fake' | 'real' {
  const prod = isProductionSite(env);
  const mode = env.INTEGRATIONS_MODE?.trim() || (prod ? 'real' : 'fake');
  if (mode !== 'fake' && mode !== 'real') throw new Error(`INTEGRATIONS_MODE 는 'fake' 또는 'real' 이어야 합니다 (지금: '${mode}')`);
  if (prod && mode === 'fake')
    throw new Error(
      '운영(APP_ENV=production, 또는 APP_ENV 없이 NODE_ENV=production)에서는 가짜 연동(INTEGRATIONS_MODE=fake)을 쓸 수 없습니다. 실제 업체 설정을 넣어 주세요',
    );
  return mode;
}

/** 같은 설정이면 같은 객체를 돌려줍니다 (가짜 구현의 메모리 상태를 요청끼리 공유하기 위함) */
export function getIntegrations(env: Env = process.env): Integrations {
  const mode = integrationsMode(env);
  const key = `${mode}|${env.PG_WEBHOOK_SECRET ?? ''}`;
  if (cached?.key === key) return cached.value;
  const value = mode === 'fake' ? createFakeIntegrations({ webhookSecret: env.PG_WEBHOOK_SECRET || undefined }) : createReal();
  cached = { key, value };
  return value;
}

/** 테스트용: 가짜 구현을 꺼내 상태를 보거나 실패를 흉내 냅니다 */
export function getFakeIntegrations(env: Env = process.env): FakeIntegrations {
  const i = getIntegrations(env);
  if (i.mode !== 'fake') throw new Error('가짜 연동 모드가 아닙니다');
  return i as FakeIntegrations;
}

/** 테스트용: 만들어 둔 연동 객체를 버립니다 */
export function resetIntegrations() {
  cached = null;
}

function createReal(): Integrations {
  // TODO(실제 연동): 업체 계약 후 같은 인터페이스로 구현해 붙입니다. 후보 (reference/rules/INTEGRATIONS.md, 계약 전 조건 확인 필요)
  //  - 결제(PG): 토스페이먼츠, KG이니시스, NHN KCP — 다단계 업종 심사 때문에 2곳 이상 동시 상담
  //  - 휴대폰 본인확인: NICE평가정보, KCB, PASS
  //  - 알림톡·문자: NHN Cloud, 솔라피(Solapi), 알리고
  //  - 공제조합: 직접판매공제조합 / 한국특수판매공제조합 (가입한 곳, API 없으면 일괄 파일 방식)
  //  - 계좌 실명확인 + 대량 이체: 은행 펌뱅킹, 헥토파이낸셜 등
  //  - 앱 푸시: FCM(안드로이드) · APNs(iOS)
  // 비밀값(API 키, 웹훅 서명 키)은 AWS Secrets Manager 에서 읽습니다 (DEV_DESIGN 14장).
  throw new Error('실제 외부 연동은 아직 구현되지 않았습니다(업체 계약 전). 개발·테스트는 INTEGRATIONS_MODE=fake 로 실행하세요');
}
