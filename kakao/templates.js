// 알림톡 템플릿 목록
// - templateIdEnv: 솔라피 콘솔에서 검수 승인 후 받은 템플릿 ID를 넣을 환경변수 이름
// - variables: 템플릿 본문의 #{변수} 이름 (검수본과 글자 하나까지 같아야 함)
// - fallback: 알림톡 실패 시 SMS로 대신 보낼 문구
//
// 새 알림을 추가하려면 여기에 항목 하나를 추가하고, 솔라피 콘솔에서 같은 문구로 검수를 받으세요.

const BRAND = process.env.KAKAO_BRAND_NAME || '세게뱅크';

module.exports = {
  ORDER_COMPLETE: {
    templateIdEnv: 'KAKAO_TPL_ORDER_COMPLETE',
    // 검수 신청할 본문 예시:
    // [세게뱅크] #{이름}님, 주문이 완료되었습니다.
    // 주문번호: #{주문번호}
    // 결제금액: #{금액}원
    variables: ['이름', '주문번호', '금액'],
    fallback: (v) => `[${BRAND}] ${v['이름']}님, 주문(${v['주문번호']})이 완료되었습니다. 결제금액 ${v['금액']}원`,
  },

  AUTH_CODE: {
    templateIdEnv: 'KAKAO_TPL_AUTH_CODE',
    // 검수 신청할 본문 예시:
    // [세게뱅크] 인증번호는 [#{인증번호}]입니다.
    // 3분 안에 입력해 주세요.
    variables: ['인증번호'],
    fallback: (v) => `[${BRAND}] 인증번호는 [${v['인증번호']}]입니다. 3분 안에 입력해 주세요.`,
  },
};
