# 법정의무교육 관리 프로그램

소개뱅크의 법정의무교육 이수 현황, 수료 기록, **담당 관리자 재지정**을 관리합니다.

## 기능

1. 직원 등록, 퇴사 처리 (퇴사자가 담당자였다면 "재지정 필요" 표시)
2. 교육별·기간별 이수 현황과 미이수자 명단 (성희롱 예방교육은 대표 포함, 퇴직연금 교육은 임원 제외)
3. 수료 기록 등록 (같은 기간에 중복 등록하면 거부)
4. 담당자 재지정: 교육 담당 관리자 / 개인정보보호책임자
   - 사유를 반드시 입력하고, 이력은 지우지 않고 종료일만 기록
   - 교육 담당 관리자를 재지정하면 새 토큰이 **한 번만** 표시되고 이전 토큰은 즉시 무효
   - 대표가 보관하는 비상 토큰으로 최초 지정 또는 비상 재지정

## 실행

```bash
cd training
npm ci
ADMIN_BOOTSTRAP_TOKEN='20자 이상 임의 문자열' npm start   # 기본 포트 3100
# 브라우저에서 http://localhost:3100 접속 → 비상 토큰으로 로그인 → 직원 등록 → 담당자 지정
```

| 환경변수 | 기본값 | 설명 |
|---|---|---|
| `ADMIN_BOOTSTRAP_TOKEN` | (필수) | 대표 보관용 비상 토큰 |
| `PORT` | 3100 | 포트 |
| `TRAINING_DATA_FILE` | `training/data/training.json` | 데이터 파일 (백업 대상) |

## 테스트

```bash
npm test
```

## API 요약 (모두 `Authorization: Bearer <토큰>` 필요)

| 메서드 | 경로 | 설명 |
|---|---|---|
| GET | `/api/status?year=2026` | 이수 현황 |
| POST | `/api/employees` | 직원 등록 `{name, dept, jobType: dev/sales/office, isExecutive}` |
| PATCH | `/api/employees/:id` | 수정, 퇴사 처리 `{active:false}` |
| PATCH | `/api/courses/:id` | 교육 활성화 (예: 산업안전보건교육 의무 확인 후 `{active:true}`) |
| POST | `/api/completions` | 수료 기록 `{employeeId, courseId, completedAt, method, evidence}` |
| GET | `/api/designations` | 현재 담당자, 공석, 지정 이력 |
| POST | `/api/designations/:role/reassign` | 재지정 `{employeeId, reason, effectiveDate}` |

## 운영 시 주의

- 데이터는 JSON 파일 하나에 저장됩니다. 직원 20명 규모 기준이며, 100명이 넘으면 DB로 옮기는 것을 권장합니다.
- 데이터 파일을 매일 백업하세요 (예: S3).
- 외부에 공개할 때는 반드시 HTTPS(예: 기존 Caddy) 뒤에 두세요. 토큰이 평문으로 오가면 안 됩니다.
- 비상 토큰은 대표만 보관하고, 사용한 뒤에는 바꾸세요.
- 기존 CodeDeploy 설정(`appspec.yml`)은 저장소 최상위 앱을 배포합니다. 이 프로그램은 `training/` 폴더에 따로 있으므로 같은 서버에서 쓰려면 PM2로 별도 실행이 필요합니다.
