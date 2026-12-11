## 무엇을 왜 바꿨나요

## 관련 작업 ID (예: S1 AUTH-1)

## 확인
- [ ] 테스트 추가·통과 (`pnpm test`)
- [ ] 금액 계산은 `@sogaebank/bonus-engine`의 함수만 사용
- [ ] 돈이 바뀌는 POST에 `Idempotency-Key` 처리
- [ ] DB 변경이면 `db/` 새 번호 파일 + 되돌리기 SQL
- [ ] 기준이 바뀌었으면 `docs/DEV_DESIGN.md`와 부록 A 수정
- [ ] 비밀값·개인정보가 들어가지 않음
