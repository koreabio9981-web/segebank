# 시안 테마 (2026-12-05)

"AI가 만든 듯한" 느낌(보라·파랑 그라데이션, 유리 카드, 빛나는 그림자, 그라데이션 글자)을 걷어 내고, 영역별로 두 가지 테마를 섞어 씁니다.

| 영역 | 화면 | 테마 | 주요 색 |
|---|---|---|---|
| 손님용 | mall, account, myshop, viral, index(시안 목록), franchise | A 따뜻한 미니멀 `theme-warm.css` | 바탕 #f7f4ee · 글자 #26231f · 포인트 #2f5d50 (짙은 초록) · 강조 #c8643b |
| 업무용 | office, seller, admin | C 차분한 고급 `theme-premium.css` | 바탕 #f3efe7 · 포인트 #1f3050 (남색) · 금색 #a8844a · 남색 사이드 메뉴 · 제목 Noto Serif KR |

- 불러오는 순서: `common.css` → `ios.css` → `trend.css` → 구글 폰트(Noto Sans KR, Noto Serif KR) → `theme-base.css` → 영역 테마
- `theme-base.css`: 모양 규칙(단색 카드 + 1px 선, 단색 버튼, 사이드 메뉴, 표). 색은 변수로만 받음.
- `theme-fresh.css`(B 산뜻한 커머스)는 비교용으로 남겨 둠. 영역 테마 줄만 바꾸면 적용됩니다.
- demo.html(데모 첫 화면): 같은 A 색으로 자체 스타일을 바꿈(짙은 초록 띠 + 테라코타 버튼, 노트북·휴대폰 그림도 같은 색). 어두운 화면 모드 지원. preview.html 은 옛 안내 페이지라 그대로 둠.
- 비교 보드: `design/theme_compare.png` (지금 / A / B / C × 몰·오피스·관리자·모바일)
- 실제 개발 반영 시: 위 변수 값을 디자인 토큰(색·모서리·글꼴 값 모음)으로 옮기면 됩니다.
