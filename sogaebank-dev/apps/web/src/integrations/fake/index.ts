// 가짜 구현 묶음 (테스트·로컬 전용, 운영에서는 index.ts 가 막습니다)
import type { Integrations } from '../types';
import { FakeBanking } from './banking';
import { FakeIdentityVerifier } from './identity';
import { FakeMessageSender } from './message';
import { FakeMutualAid } from './mutual-aid';
import { FakePaymentGateway } from './payment';
import { FakePushSender } from './push';

export { FakeBanking, FakeIdentityVerifier, FakeMessageSender, FakeMutualAid, FakePaymentGateway, FakePushSender };

export interface FakeIntegrations extends Integrations {
  mode: 'fake';
  payment: FakePaymentGateway;
  identity: FakeIdentityVerifier;
  message: FakeMessageSender;
  mutualAid: FakeMutualAid;
  banking: FakeBanking;
  push: FakePushSender;
  /** 모든 가짜 상태를 비웁니다 (테스트 사이에 호출) */
  reset(): void;
}

export function createFakeIntegrations(opts: { webhookSecret?: string; now?: () => Date } = {}): FakeIntegrations {
  const now = opts.now ?? (() => new Date());
  const f = {
    mode: 'fake' as const,
    payment: new FakePaymentGateway(opts.webhookSecret, now),
    identity: new FakeIdentityVerifier(now),
    message: new FakeMessageSender(now),
    mutualAid: new FakeMutualAid(now),
    banking: new FakeBanking(now),
    push: new FakePushSender(now),
    reset() {
      f.payment.reset();
      f.identity.reset();
      f.message.reset();
      f.mutualAid.reset();
      f.banking.reset();
      f.push.reset();
    },
  };
  return f;
}
