// 가짜 알림톡·문자: 실제로 보내지 않고 메모리 발송함(outbox)에 쌓습니다
import { ApiError } from '@/lib/errors';
import { assertPhone } from '../common';
import type { MessageChannel, MessageInput, MessageResult, MessageSender } from '../types';

export interface OutboxEntry {
  messageId: string;
  /** 숫자만 */
  to: string;
  template: string;
  vars: Record<string, string | number>;
  requestedChannel: MessageChannel;
  /** 시도한 채널 순서대로 (예: ALIMTALK 실패 → SMS 성공) */
  attempts: { channel: MessageChannel; ok: boolean; error?: string; at: Date }[];
  result: MessageResult;
}

export class FakeMessageSender implements MessageSender {
  private box: OutboxEntry[] = [];
  private seq = 0;
  private fail = { alimtalk: false, sms: false };

  constructor(private now: () => Date = () => new Date()) {}

  reset() {
    this.box = [];
    this.seq = 0;
    this.fail = { alimtalk: false, sms: false };
  }

  /** 테스트용: 채널별로 실패하게 만듭니다 */
  setFailure(opts: { alimtalk?: boolean; sms?: boolean }) {
    this.fail = { ...this.fail, ...opts };
  }

  /** 테스트용: 보낸 기록 (to 를 주면 그 번호만) */
  outbox(to?: string): OutboxEntry[] {
    const t = to?.replace(/\D/g, '');
    return this.box.filter((e) => !t || e.to === t);
  }

  private trySend(channel: MessageChannel): { ok: boolean; error?: string } {
    if (channel === 'ALIMTALK' && this.fail.alimtalk) return { ok: false, error: '알림톡 발송 실패(가짜)' };
    if (channel === 'SMS' && this.fail.sms) return { ok: false, error: '문자 발송 실패(가짜)' };
    return { ok: true };
  }

  async send({ to, template, vars, channel }: MessageInput): Promise<MessageResult> {
    const phone = assertPhone(to);
    if (!template) throw new ApiError(400, 'INVALID_TEMPLATE', '템플릿이 없습니다');
    if (channel !== 'ALIMTALK' && channel !== 'SMS') throw new ApiError(400, 'INVALID_CHANNEL', '알 수 없는 발송 채널입니다');

    const messageId = `fake_msg_${String(++this.seq).padStart(6, '0')}`;
    const attempts: OutboxEntry['attempts'] = [];
    const first = this.trySend(channel);
    attempts.push({ channel, ...first, at: this.now() });

    let result: MessageResult;
    if (first.ok) {
      result = { messageId, status: 'SENT', channel, sentAt: this.now() };
    } else if (channel === 'ALIMTALK') {
      // 알림톡이 실패하면 문자로 다시 보냅니다 (대체 발송)
      const sms = this.trySend('SMS');
      attempts.push({ channel: 'SMS', ...sms, at: this.now() });
      result = sms.ok
        ? { messageId, status: 'FALLBACK', channel: 'SMS', sentAt: this.now(), error: first.error }
        : { messageId, status: 'FAILED', channel: 'SMS', sentAt: this.now(), error: `${first.error}; ${sms.error}` };
    } else {
      result = { messageId, status: 'FAILED', channel, sentAt: this.now(), error: first.error };
    }
    this.box.push({ messageId, to: phone, template, vars: { ...vars }, requestedChannel: channel, attempts, result });
    return result;
  }
}
