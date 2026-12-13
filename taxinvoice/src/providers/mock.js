'use strict';
// 실제 발급 없이 흐름을 시험하는 가짜 연동. failNext()로 오류 상황도 재현
function createMockProvider() {
  const docs = new Map(); // key: corpNum|mgtKey
  let failMode = null;    // 'before' = 발급 전 실패, 'after' = 발급은 됐는데 응답 유실(시간 초과)
  let seq = 0;

  return {
    name: 'mock',
    docs,
    failNext(mode = 'before') { failMode = mode; },

    async joinMember() { return { alreadyMember: false }; },
    async getCertRegistUrl(corpNum) { return `https://example.invalid/cert?corp=${corpNum}`; },
    async getCertExpireDate() { return new Date(Date.now() + 300 * 86400000); },

    async issue(issuer, inv, items) {
      const key = `${issuer.corp_num}|${inv.mgt_key}`;
      if (failMode === 'before') { failMode = null; throw new Error('[mock] 발급 실패'); }
      if (docs.has(key)) throw new Error('[mock] 이미 사용 중인 문서번호');
      const ntsConfirmNum = `MOCK${String(++seq).padStart(20, '0')}`;
      docs.set(key, { status: 'ISSUED', ntsConfirmNum, inv, items });
      if (failMode === 'after') { failMode = null; throw new Error('[mock] 응답 시간 초과'); }
      return { ntsConfirmNum };
    },

    async getInfo(corpNum, mgtKey) {
      const d = docs.get(`${corpNum}|${mgtKey}`);
      return d ? { status: d.status, ntsConfirmNum: d.ntsConfirmNum } : null;
    },

    async cancelIssue(corpNum, mgtKey) {
      const d = docs.get(`${corpNum}|${mgtKey}`);
      if (!d) throw new Error('[mock] 문서 없음');
      if (d.status === 'NTS_SENT') throw new Error('[mock] 국세청 전송 후에는 취소 불가');
      d.status = 'CANCELED';
      return { code: 1 };
    },
  };
}

module.exports = { createMockProvider };
