# 카카오 알림톡 연동 가이드 (솔라피 + Node.js)

## 결론

고객에게 주문·인증번호 같은 **정보성 알림**을 카카오톡으로 보냅니다.
발송은 **솔라피(SOLAPI)** 를 거치고, 알림톡이 실패하면 **SMS로 대신 보냅니다**.

```
앱(Express) ──sendAlimtalk()──▶ 솔라피 API ──▶ 카카오 알림톡
                                       └─(실패 시)─▶ SMS 대체 발송
비밀값: SSM Parameter Store(/segebank/*) ──scripts/env.sh──▶ 환경변수
```

## 추가된 파일

| 파일 | 역할 |
|---|---|
| `kakao/notify.js` | 발송 모듈. `sendAlimtalk(템플릿키, 번호, 변수)` |
| `kakao/templates.js` | 템플릿 목록 (템플릿 ID 환경변수, 변수 이름, SMS 대체 문구) |
| `kakao/test-send.js` | 실제 발송 테스트 명령 |
| `kakao/notify.test.js` | 실제 발송 없이 하는 단위 테스트 |
| `kakao/.env.example` | 필요한 환경변수 목록 |
| `scripts/env.sh` | SSM Parameter Store에서 비밀값을 불러오는 코드 추가 |

## 1단계: 카카오톡 채널 준비 (가장 오래 걸리므로 먼저)

1. https://business.kakao.com 에서 **카카오톡 채널** 개설
2. 채널 관리자센터에서 **비즈니스 인증** 신청 (사업자등록증 필요)
3. 채널 **검색용 아이디**(예: `@세게뱅크`)를 확인해 둠

## 2단계: 솔라피 설정

1. https://console.solapi.com 가입 후 잔액 충전
2. **발신번호 등록**: 회사 번호라면 통신서비스 이용증명원이 필요합니다
3. **카카오 채널 연동**: 검색용 아이디 입력 → 관리자 휴대폰으로 받은 인증번호 입력 → `KA01PF...` 형태의 **pfId** 확인
4. **템플릿 등록 및 검수 신청**: `kakao/templates.js` 주석에 적힌 본문을 **그대로** 입력
   - 변수 이름(`#{이름}` 등)과 줄바꿈, 띄어쓰기까지 같아야 발송됩니다
   - 광고성 문구(할인, 이벤트, 쿠폰)가 들어가면 반려됩니다
   - 승인되면 `KA01TP...` 형태의 **템플릿 ID** 확인
5. **API Key 발급**: 가능하면 허용 IP에 EC2의 **Elastic IP(고정 IP)** 만 등록

> 요금, 검수 기간, 제출 서류는 바뀔 수 있습니다. 솔라피 콘솔의 최신 안내를 확인하세요.

## 3단계: 비밀값을 SSM Parameter Store에 저장

로컬 PC(AWS CLI 로그인 상태)에서 실행합니다. 리전은 서울(`ap-northeast-2`) 기준입니다.

```bash
R=ap-northeast-2
put() { aws ssm put-parameter --region $R --name "/segebank/$1" --value "$2" --type SecureString --overwrite; }

put SOLAPI_API_KEY      'NCS...'
put SOLAPI_API_SECRET   '...'
put KAKAO_PFID          'KA01PF...'
put SENDER_PHONE        '0212345678'
put KAKAO_TPL_ORDER_COMPLETE 'KA01TP...'
put KAKAO_TPL_AUTH_CODE      'KA01TP...'
```

EC2 역할(`segebank-ec2-role`)에 아래 인라인 정책을 추가합니다. `<계정ID>`는 본인 AWS 계정 번호로 바꾸세요.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "ssm:GetParametersByPath",
      "Resource": "arn:aws:ssm:ap-northeast-2:<계정ID>:parameter/segebank*"
    },
    {
      "Effect": "Allow",
      "Action": "kms:Decrypt",
      "Resource": "*",
      "Condition": { "StringEquals": { "kms:ViaService": "ssm.ap-northeast-2.amazonaws.com" } }
    }
  ]
}
```

배포할 때 `scripts/env.sh`가 이 값들을 환경변수로 불러오고, PM2가 그 환경변수로 앱을 실행합니다.
값을 바꾼 뒤에는 **다시 배포하거나** EC2에서 `source scripts/env.sh && pm2 restart segebank --update-env`를 실행하세요.

## 4단계: 앱 코드에 넣기

1. 이 저장소의 `kakao/` 폴더를 앱(CodeCommit) 저장소 최상위에 복사합니다.
2. 패키지를 설치합니다 (솔라피 SDK 6.x는 Node 18 이상 필요).
   ```bash
   npm install solapi
   ```
3. 알림을 보낼 곳에서 호출합니다.
   ```js
   const { sendAlimtalk } = require('./kakao/notify');

   app.post('/orders/:id/complete', async (req, res) => {
     // ... 주문 처리 ...
     const r = await sendAlimtalk('ORDER_COMPLETE', req.body.phone, {
       이름: req.body.name,
       주문번호: req.params.id,
       금액: Number(req.body.amount).toLocaleString('ko-KR'),
     });
     // r = { ok: true, groupId } 또는 { ok: false, error }
     // 알림 실패로 주문이 실패하지 않도록 예외를 던지지 않음
     res.json({ ok: true, notified: r.ok });
   });
   ```
4. `package.json`의 테스트에 단위 테스트를 포함하면 CodeBuild에서 함께 검사됩니다.
   ```json
   "scripts": { "test": "node --test kakao/notify.test.js" }
   ```

### 새 알림 추가하는 법

1. `kakao/templates.js`에 항목을 추가합니다 (`templateIdEnv`, `variables`, `fallback`)
2. 솔라피에서 같은 본문으로 검수를 받습니다
3. 승인된 템플릿 ID를 SSM `/segebank/<templateIdEnv>`에 저장합니다

## 5단계: 테스트

```bash
# 1) 단위 테스트 (발송 안 함, 키 불필요)
node --test kakao/notify.test.js

# 2) 실제 발송 (EC2에서, 본인 번호로)
cd /home/ec2-user/segebank && source scripts/env.sh
node kakao/test-send.js AUTH_CODE 01012345678 인증번호=123456
node kakao/test-send.js ORDER_COMPLETE 01012345678 이름=홍길동 주문번호=T001 금액=15,000
```

`ok: true`는 **솔라피가 접수했다**는 뜻입니다. 실제 도착 여부는 솔라피 콘솔 > **메시지 로그**에서 확인하세요.

## 오류 확인 순서

| 순서 | 메시지/증상 | 원인 | 해결 |
|---|---|---|---|
| 1 | `환경변수 누락: ...` | SSM 값이 없거나 불러오지 못함 | `aws ssm get-parameters-by-path --path /segebank/` 실행해 보기, EC2 역할 권한 확인 |
| 2 | `fetch failed`, 시간 초과 | EC2가 외부로 나가지 못함 | 보안 그룹 아웃바운드 443, NAT/인터넷 게이트웨이 확인 |
| 3 | 인증 오류(API Key) | 키 오타 또는 허용 IP 불일치 | 솔라피 콘솔의 허용 IP에 EC2 Elastic IP 등록 |
| 4 | 템플릿 관련 실패 코드 | 변수·본문이 검수본과 다름 | `templates.js` 변수 이름과 솔라피 템플릿 원문 비교 |
| 5 | 발신번호 관련 실패 | 등록하지 않은 번호 | 솔라피 발신번호 승인 상태 확인 |
| 6 | 잔액 부족 | 충전금 소진 | 자동 충전 설정 |
| 7 | 접수는 됐는데 문자로만 옴 | 받는 사람이 카카오톡 미사용 등 | 정상 동작(SMS 대체 발송). 메시지 로그에서 사유 확인 |

## 운영·보안 주의사항

1. API Secret은 저장소에 커밋하지 않습니다. `kakao/.env.example`에는 이름만 있습니다.
2. 로그에는 전화번호가 `010****5678`처럼 가려져 기록됩니다.
3. 같은 주문에 알림이 두 번 가지 않도록, 앱에서 주문 ID 기준으로 "이미 보냈는지" 기록해 두세요.
4. 한 번에 수천 건 이상 보낼 때는 요청을 하나씩 보내지 말고 큐(예: SQS)로 나눠 처리하세요.
5. 광고성 메시지(이벤트, 할인)는 알림톡으로 보낼 수 없습니다. 수신 동의를 받은 고객에게 별도 상품(친구톡/브랜드 메시지)으로 보내야 합니다.

## 현장 체크리스트

- [ ] 카카오톡 채널 개설 및 비즈니스 인증 승인
- [ ] 솔라피 충전, 발신번호 승인
- [ ] 채널 연동 완료(pfId 확인)
- [ ] 템플릿 검수 승인(템플릿 ID 확인)
- [ ] API Key 발급, 허용 IP 등록
- [ ] SSM에 값 저장, EC2 역할 권한 추가
- [ ] `node --test kakao/notify.test.js` 통과
- [ ] 본인 번호로 알림톡 수신 확인
- [ ] 카카오톡 없는 번호로 SMS 대체 수신 확인
