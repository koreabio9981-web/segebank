#!/usr/bin/env node
// 실제 발송 테스트 (본인 번호로 먼저 해 보세요)
// 사용법: node kakao/test-send.js <템플릿키> <휴대폰번호> 변수=값 ...
// 예시:   node kakao/test-send.js ORDER_COMPLETE 01012345678 이름=홍길동 주문번호=T001 금액=15,000
//         node kakao/test-send.js AUTH_CODE 01012345678 인증번호=123456

const { sendAlimtalk } = require('./notify');

const [templateKey, phone, ...pairs] = process.argv.slice(2);
if (!templateKey || !phone) {
  console.log('사용법: node kakao/test-send.js <템플릿키> <휴대폰번호> 변수=값 ...');
  process.exit(1);
}
const values = Object.fromEntries(
  pairs.map((p) => {
    const i = p.indexOf('=');
    return [p.slice(0, i), p.slice(i + 1)];
  })
);

sendAlimtalk(templateKey, phone, values).then((r) => {
  console.log(JSON.stringify(r, null, 2));
  console.log(r.ok ? '→ 솔라피 콘솔 > 메시지 로그에서 최종 도착 여부를 확인하세요' : '→ 아래 문서의 "오류 확인 순서"를 참고하세요');
  process.exit(r.ok ? 0 : 1);
});
