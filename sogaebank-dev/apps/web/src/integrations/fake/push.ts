// 가짜 앱 푸시: 'bad' 로 시작하는 토큰은 무효 토큰으로 처리합니다
import { ApiError } from '@/lib/errors';
import type { PushInput, PushSender } from '../types';

export class FakePushSender implements PushSender {
  private sentList: (PushInput & { at: Date })[] = [];

  constructor(private now: () => Date = () => new Date()) {}

  reset() {
    this.sentList = [];
  }

  /** 테스트용: 보낸 푸시 */
  sent() {
    return [...this.sentList];
  }

  async send(input: PushInput) {
    if (!input.token) throw new ApiError(400, 'INVALID_PUSH_TOKEN', '푸시 토큰이 없습니다');
    if (input.token.startsWith('bad')) return { ok: false, invalidToken: true };
    this.sentList.push({ ...input, at: this.now() });
    return { ok: true };
  }
}
