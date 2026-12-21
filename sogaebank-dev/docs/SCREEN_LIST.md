# 소개뱅크 화면 목록 (2026-12-11)

> 기준: 화면 명세 `docs/screens/01~07` + 메뉴 정의 `apps/web/src/ui/nav/menus.ts`
> 상태: ✅ 실제 기능 완성(1단계) · 🎨 시안 완성(예시 데이터 화면, 2단계 이후 실제 데이터 연결) · ➕ 명세 외 추가 화면
> 시안 화면은 실제 앱 안에 예시 데이터로 만들고, 2단계 이후 실제 데이터로 바꿉니다.

## 요약

| 영역 | 화면 수 | 실제 기능 | 시안 완성 |
|---|---|---|---|
| 1. 쇼핑몰 (MALL) | 15 | 7 | 8 |
| 2. 로그인·가입 (ACC-01~08) | 9 | 9 | 0 |
| 3. 유료회원·포인트·설치 (ACC-09~17) | 9 | 0 | 9 |
| 4. 개인몰 (SHOP) | 9 | 0 | 9 |
| 5. 회원 오피스 (OFF) | 23 | 0 | 23 |
| 6. 판매자센터 (SEL) | 11 | 0 | 11 |
| 7. 관리자 (ADM) | 20 | 0 | 20 |
| 8. 분양 B·C (SEL-20·21, SF, PLT, C) | 11 | 0 | 11 |
| **합계** | **107** | **16** | **91** |

(표의 줄 기준으로 셉니다. 개인몰 손님 화면 SHOP-07 은 1장 쇼핑몰에만 셉니다. 탭·상태별 화면(예: 입점 반려·정지, 분양 생성 ①~④)까지 나눠 찍은 시안 파일에는 **127개** 화면이 들어 있습니다.)

---

## 1. 쇼핑몰 (MALL)

| # | ID | 화면 | 주소 | 상태 |
|---|---|---|---|---|
| 1 | MALL-01 | 홈 | `/` | ✅ |
| 2 | MALL-02 | 카테고리 상품 목록 | `/category`, `/category/식품` | ✅ |
| 3 | MALL-03 | 검색 결과 | `/search?q=김치` | ✅ |
| 4 | MALL-04 | 상품 상세 (PV·중개·품절) | `/p/101`, `/p/205`, `/p/103` | ✅ |
| 5 | MALL-05 | 장바구니 (상품 담긴 상태) | `/cart` | 🎨 |
| 6 | MALL-06 | 주문·결제 | `/checkout` | 🎨 |
| 7 | MALL-07 | 주문 완료 | `/order/done` | 🎨 |
| 8 | MALL-08 | 마이페이지 | `/mypage` | ✅ |
| 9 | MALL-08 | 주문 내역 · 주문 상세 | `/mypage/orders`, `/mypage/orders/[id]` | 🎨 |
| 10 | MALL-08 | 포인트 | `/mypage/points` | 🎨 |
| 11 | MALL-08 | 배송지 · 찜 · 1:1 문의 (리뷰는 명세 확인 필요로 제외) | `/mypage/address`, `/mypage/wish`, `/mypage/qna` | 🎨 |
| 12 | MALL-09 | 고객센터 (공지 · 자주 묻는 질문) | `/notice`, `/faq` | 🎨 |
| 13 | SHOP-07 | 개인몰 홈 (손님) | `/shop/kim01` | 🎨 |
| 14 | ➕ | 로그인 상태 홈 | `/` | ✅ |
| 15 | ➕ | 검색 결과 없음 | `/search?q=없는상품` | ✅ |

## 2. 로그인·회원가입 (ACC-01~08)

| # | ID | 화면 | 주소 | 상태 |
|---|---|---|---|---|
| 1 | ACC-01 | 로그인 / 휴대폰 로그인 | `/login`, `/login/phone` | ✅ |
| 2 | ACC-02 | 아이디 찾기 / 비밀번호 재설정 | `/find-account`, `?tab=reset` | ✅ |
| 3 | ACC-03 | 추천 링크 진입 | `/r/kim01` → `/signup` | ✅ |
| 4 | ACC-04 | 가입 ① 약관 동의 | `/signup/terms` | ✅ |
| 5 | ACC-05 | 가입 ② 본인인증 | `/signup/verify` | ✅ |
| 6 | ACC-06 | 가입 ③ 아이디·비밀번호 | `/signup/account` | ✅ |
| 7 | ACC-07 | 가입 ④ 추천인 확인 | `/signup/referrer` | ✅ |
| 8 | ACC-08 | 가입 완료 | `/signup/done` | ✅ |
| 9 | ➕ | 간편 가입 (소비자) | `/signup/simple` | ✅ |

## 3. 유료회원·포인트·설치 (ACC-09~17)

| # | ID | 화면 | 주소 | 상태 |
|---|---|---|---|---|
| 1 | ACC-09 | 홈 화면 설치 방법 | `/install` | 🎨 |
| 2 | ACC-10 | 설치 안내 (3번째 방문) | `/install/hint` | 🎨 |
| 3 | ACC-11 | 인터넷 끊김 | `/offline` | 🎨 |
| 4 | ACC-12 | 유료회원 안내 | `/membership` | 🎨 |
| 5 | ACC-13 | 충전 결제 | `/membership/charge` | 🎨 |
| 6 | ACC-14 | 충전 완료 | `/membership/charged` | 🎨 |
| 7 | ACC-15 | 내 포인트 (휴대폰) | `/membership/wallet` | 🎨 |
| 8 | ACC-16 | 충전 포인트 환불 신청 | `/membership/refund` | 🎨 |
| 9 | ACC-17 | 환불 신청 완료 | `/membership/refunded` | 🎨 |

## 4. 개인몰 (SHOP)

| # | ID | 화면 | 주소 | 상태 |
|---|---|---|---|---|
| 1 | SHOP-01 | 내 쇼핑몰 소개 | `/myshop` | 🎨 |
| 2 | SHOP-02 | 개설 ① 주소 | `/myshop/open/1` | 🎨 |
| 3 | SHOP-03 | 개설 ② 소개 | `/myshop/open/2` | 🎨 |
| 4 | SHOP-04 | 개설 ③ 디자인 | `/myshop/open/3` | 🎨 |
| 5 | SHOP-05 | 개설 ④ 진열 방식 | `/myshop/open/4` | 🎨 |
| 6 | SHOP-06 | 개설 완료·공유 | `/myshop/open/done` | 🎨 |
| 7 | SHOP-07 | 개인몰 홈 (손님) | `/shop/kim01` | 🎨 (1장 쇼핑몰과 같은 화면) |
| 8 | SHOP-08 | 내 쇼핑몰 관리 | `/myshop/manage` | 🎨 |
| 9 | SHOP-09 | 진열 상품 고르기 | `/myshop/items` | 🎨 |
| 10 | SHOP-10 | 개인몰 실적 | `/myshop/stats` | 🎨 |

## 5. 회원 오피스 (OFF) — 왼쪽 메뉴 순서

| # | ID | 화면 | 주소 | 상태 |
|---|---|---|---|---|
| 1 | OFF-01 | 오피스 홈 | `/office` | 🎨 |
| 2 | OFF-02 | 매출 내역 | `/office/sales` | 🎨 |
| 3 | OFF-03 | 수당 내역 | `/office/bonus` | 🎨 |
| 4 | OFF-04 | 일별 정산 | `/office/daily` | 🎨 |
| 5 | OFF-05 | 내 직급 · 수당 자격 | `/office/rank` | 🎨 |
| 6 | OFF-06 | 내 포인트 지갑 | `/office/wallet` | 🎨 |
| 7 | OFF-06 | 출금 신청 | `/office/withdraw` | 🎨 |
| 8 | OFF-06 | 출금 내역 | `/office/withdrawals` | 🎨 |
| 9 | OFF-07 | 바이너리 계보도 — 수직/가로 트리·목록, 단계 1~20, 빈자리 보기/숨기기 | `/office/binary` | 🎨 |
| 10 | OFF-08 | 추천 관계도 — 수직/가로 트리·목록, 단계 1~20 | `/office/tree` | 🎨 |
| 11 | OFF-09 | 마이팀 정보 | `/office/team` | 🎨 |
| 12 | OFF-10 | 판매원 등록 | `/office/register` | 🎨 |
| 13 | OFF-11 | 판매원 등록증 | `/office/card` | 🎨 |
| 14 | OFF-12 | 수당 기준서 보기 | `/office/rules` | 🎨 |
| 15 | OFF-13 | 판매원 탈퇴 | `/office/leave` | 🎨 |
| 16 | OFF-14 | 개인정보 보기 | `/office/profile` | 🎨 |
| 17 | OFF-15 | 개인정보 수정 | `/office/profile-edit` | 🎨 |
| 18 | OFF-16 | 비밀번호 변경 | `/office/password` | 🎨 |
| 19 | OFF-17 | 금융정보 수정 | `/office/bank` | 🎨 |
| 20 | OFF-18 | 공지사항 | `/office/notice` | 🎨 |
| 21 | OFF-19 | 1:1 문의 | `/office/qna` | 🎨 |
| 22 | ➕ | 언어 변환 | `/office/language` | 🎨 |
| 23 | ➕ | 로그아웃 확인 | `/office/logout` | 🎨 |
| 24 | — | (메뉴의 "쇼핑몰"은 몰 홈으로 이동) | `/` | — |

## 6. 판매자센터 (SEL)

| # | ID | 화면 | 주소 | 상태 |
|---|---|---|---|---|
| 1 | SEL-01 | 입점 신청 | `/seller/apply` | 🎨 |
| 2 | SEL-02 | 심사 중 · 반려 · 정지 안내 | `/seller/status` | 🎨 |
| 3 | SEL-03 | 판매자 홈 | `/seller` | 🎨 |
| 4 | SEL-04 | 상품 목록 | `/seller/products` | 🎨 |
| 5 | SEL-05 | 상품 개별 등록 | `/seller/add` | 🎨 |
| 6 | SEL-06 | 상품 일괄 등록 | `/seller/bulk` | 🎨 |
| 7 | SEL-07 | 주문 · 배송 관리 | `/seller/orders` | 🎨 |
| 8 | SEL-08 | 정산 내역 | `/seller/settle` | 🎨 |
| 9 | SEL-09 | 상품 문의 | `/seller/qna` | 🎨 |
| 10 | SEL-10 | 판매자 정보 | `/seller/info` | 🎨 |
| 11 | SEL-11 | 판매자 공지 | `/seller/notice` | 🎨 |

## 7. 관리자 (ADM)

| # | ID | 화면 | 주소 | 상태 |
|---|---|---|---|---|
| 1 | ADM-01 | 관리자 대시보드 | `/admin` | 🎨 |
| 2 | ADM-02 | 판매자 입점 승인 | `/admin/seller-approve` | 🎨 |
| 3 | ADM-03 | 판매자 목록 | `/admin/sellers` | 🎨 |
| 4 | ADM-04 | 판매자 정산 | `/admin/seller-settle` | 🎨 |
| 5 | ADM-05 | 전체 상품 | `/admin/products` | 🎨 |
| 6 | ADM-06 | 카테고리 | `/admin/categories` | 🎨 |
| 7 | ADM-07 | 전체 주문 | `/admin/orders` | 🎨 |
| 8 | ADM-08 | 회원 관리 | `/admin/members` | 🎨 |
| 9 | ADM-09 | 계보도 — 바이너리/추천 관계도, 수직/가로 트리·목록, 단계 1~20, 빈자리 보기/숨기기 | `/admin/tree` | 🎨 |
| 10 | ADM-10 | 수당 정산 (일간·월말) | `/admin/bonus` | 🎨 |
| 11 | ADM-11 | 출금 승인 · 배치 | `/admin/withdrawals` | 🎨 |
| 12 | ADM-12 | 판매 방식 설정 | `/admin/sales-mode` | 🎨 |
| 13 | ADM-13 | 수당 규정 버전 | `/admin/bonus-plan` | 🎨 |
| 14 | ADM-14 | 유료회원 설정 | `/admin/membership` | 🎨 |
| 15 | ADM-15 | 포인트 관리 | `/admin/points` | 🎨 |
| 16 | ADM-16 | 분양몰 관리 | `/admin/shops` | 🎨 |
| 17 | ADM-17 | 공지 관리 | `/admin/notice` | 🎨 |
| 18 | ADM-18 | 문의 관리 | `/admin/qna` | 🎨 |
| 19 | ADM-19 | 운영 설정 — 로그인 유지 기간 · 계보도 표시 옵션 포함 | `/admin/settings` | 🎨 |
| 20 | ADM-20 | 파손 반품 보관 | `/admin/damaged` | 🎨 |

## 8. 분양 (독립몰 B형 · 업체몰 C형)

| # | ID | 화면 | 사용자 | 주소 | 상태 |
|---|---|---|---|---|---|
| 1 | — | 분양 화면 목차 | 검토용 | `/franchise` | 🎨 |
| 2 | SEL-20 | 독립몰 신청·상태 | 판매자 | `/franchise/seller/apply` | 🎨 |
| 3 | SEL-21 | 독립몰 꾸미기 | 판매자 | `/franchise/seller/design` | 🎨 |
| 4 | SF-03 | 독립몰 손님 화면 | 손님 | `/franchise/store/b` | 🎨 |
| 5 | PLT-01 | 분양 업체 목록 | 플랫폼 운영자 | `/franchise/platform` | 🎨 |
| 6 | PLT-04 | 분양 사이트 생성 | 플랫폼 운영자 | `/franchise/platform/create` | 🎨 |
| 7 | PLT-02 | 요금제·청구 | 플랫폼 운영자 | `/franchise/platform/plans` | 🎨 |
| 8 | PLT-03 | 도메인·인증서 | 플랫폼 운영자 | `/franchise/platform/domains` | 🎨 |
| 9 | C-01 | 업체 관리자 홈 | 업체 관리자 | `/franchise/partner` | 🎨 |
| 10 | C-02 | 업체 설정·PG | 업체 관리자 | `/franchise/partner/settings` | 🎨 |
| 11 | C-03 | 업체 몰 손님 화면 | 손님 | `/franchise/store/c` | 🎨 |

---

## 시안 보기 파일
모든 화면은 `sogaebank-screens.html` 한 파일에서 왼쪽 목록(검색 가능)으로 볼 수 있습니다. PC·휴대폰, 밝게·어둡게 전환, 계보도 단계 선택(1~20단계·전체)과 수직 트리/가로 트리/목록 전환이 시안 파일 안에서도 동작합니다.

## 시안 화면 공통 사항
- 화면 맨 위 노란 띠 "예시 데이터로 만든 시안 화면입니다"가 있는 화면은 `apps/web/src/mock/*` 의 예시 데이터를 씁니다.
- 입력칸·버튼은 동작하지 않습니다(출금 신청 계산, 상품 등록 PV 미리보기, 독립몰 꾸미기 미리보기는 실제 앱에서만 동작).
- 금액 계산은 `@sogaebank/bonus-engine` 공용 함수를 씁니다.
