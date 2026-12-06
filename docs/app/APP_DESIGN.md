# 소개뱅크 앱 설계서 (v0.1, 2026-12-06, 설계만)

> 대상: 앱스토어(아이폰)·플레이스토어(안드로이드)에서 내려받는 **설치형 앱(일반 앱)**.
> 기존 결정: [PLAN.md 2장](../PLAN.md) "1단계 웹+PWA, 앱스토어 등록은 오픈 후 2단계" — 이 문서는 그 **2단계 앱**의 설계입니다.
> 화면 시안: [`mockup/app.html`](../../mockup/app.html) (휴대폰 화면 12개) · 눌러 보는 시제품: [`mockup/app-proto.html`](../../mockup/app-proto.html) (데모 데이터와 연결, 2026-12-06)
> ⚠ 스토어 정책·비용·법률 항목은 바뀔 수 있습니다. "확인 필요" 표시는 제출 전에 최신 원문으로 확인하세요.

---

## 1. 결론

| 항목 | 결정(추천) |
|---|---|
| 앱 개수 | **앱 1개 "소개뱅크"** — 몰이 기본 화면, 판매원에게만 **오피스 탭**이 보임 |
| 만드는 방식 | **네이티브 껍데기 + 웹 화면(하이브리드)** — 하단 탭·로그인·생체인증·푸시·공유·QR은 앱이 직접, 상품·주문·수당 화면은 기존 모바일 웹을 앱 안에서 보여 줌 |
| 개발 도구 | **Expo(React Native) + react-native-webview** — 아이폰·안드로이드를 코드 하나로 |
| 앱에 넣는 영역 | 몰, 회원 가입·로그인, 마이페이지, 회원 오피스 |
| 앱에 안 넣는 영역 | 판매자센터·관리자(웹 전용), **유료회원 결제·포인트 충전**(1차 앱 제외, 웹에서 처리 — 7장 이유) |
| 출시 시점 | 웹 오픈·안정화 후 (웹 기능이 먼저 완성되어야 앱이 그대로 씀) |
| 기간·인원(추정) | 앱 개발자 1명 + 웹 개발자 지원, **약 8주** (심사 기간 별도) |

**판단 근거**
1. 수당·PV·정산 규칙은 서버와 웹에 이미 있습니다. 앱이 화면을 새로 만들면 규칙이 두 군데로 갈라져 틀릴 위험이 커집니다. 웹 화면을 쓰면 한 번 고치면 앱도 바로 바뀝니다.
2. 그런데 웹을 그대로 감싸기만 한 앱은 애플 심사에서 "웹사이트와 다를 게 없다"는 이유로 거절될 수 있습니다(애플 심사 지침 4.2 최소 기능, 확인 필요). 그래서 **하단 탭·생체 로그인·푸시·QR·공유는 앱이 직접** 만들어 앱다운 기능을 갖춥니다.
3. 몰과 오피스를 앱 2개로 나누면 심사·업데이트·로그인 관리가 2배가 됩니다. 소비자 회원은 오피스가 필요 없으니 탭을 숨기면 됩니다.

---

## 2. 선택지 비교

### 2-1. 만드는 방식

| 방식 | 설명 | 비용·기간 | 심사 위험 | 규칙 일치 | 추천 |
|---|---|---|---|---|---|
| ① PWA (현재) | 웹을 홈 화면에 설치 | 추가 없음 | 스토어에 안 올라감 | 최상 | 1단계 유지 |
| ② 웹 감싸기 (Capacitor 등) | 웹 전체를 앱 틀에 넣음 | 2~4주 | **높음** (최소 기능 거절) | 최상 | ✕ |
| ③ **네이티브 껍데기 + 웹 화면** | 탭·로그인·푸시·QR은 네이티브, 내용은 웹 | **약 8주** | 중간 | 최상 | ✅ **추천** |
| ④ 전부 네이티브 (Flutter/RN) | 모든 화면을 앱으로 새로 | 4~6개월 | 낮음 | 규칙 이중 관리 | 나중에 홈·목록부터 단계적으로 |

### 2-2. 앱 개수

| 구성 | 장점 | 단점 | 추천 |
|---|---|---|---|
| **앱 1개 (몰 + 오피스 탭)** | 로그인 1번, 심사·배포 1번, 손님이 판매원 되면 같은 앱에서 바로 | 다단계 기능 때문에 몰까지 심사가 늦어질 수 있음 | ✅ |
| 몰 앱 + 오피스 앱 2개 | 몰 앱은 일반 쇼핑앱으로 심사 쉬움 | 개발·심사·로그인 2배, 회원이 앱 2개 설치 | 오피스 탭이 거절될 때 대안 |
| 몰 앱만 (오피스는 웹) | 심사 가장 쉬움 | 판매원은 오피스를 브라우저로 | **심사 거절 시 대안 B** |

---

## 3. 전체 구조

```text
┌──────────── 소개뱅크 앱 (Expo / React Native) ────────────┐
│ 네이티브                                                    │
│  ├─ 시작 화면 · 권한 안내 · 강제 업데이트 확인               │
│  ├─ 로그인 (아이디 / 휴대폰 인증) · 생체인증 잠금             │
│  ├─ 하단 탭 (홈 · 카테고리 · 장바구니 · 오피스* · 마이)       │
│  ├─ 알림함 · 앱 설정 · 회원 탈퇴                             │
│  ├─ 공유 시트 · QR 보기/스캔 · 푸시 수신 · 딥링크 처리         │
│  └─ 안전 저장소(토큰)                                        │
│ 웹 화면 (WebView, 탭마다 1개)                                │
│  └─ https://sogaebank.com/...  (기존 Next.js 모바일 웹)       │
│        ↕ 브리지(정해진 메시지만): share, qr, push, logout…   │
└──────────────────────────────┬───────────────────────────┘
                               │ HTTPS
                ┌──────────────▼──────────────┐
                │ Next.js 서버 + PostgreSQL    │  ← 웹과 같은 서버·API
                │ + 앱 전용 API 5개 (6장)       │
                │ + 푸시 발송 (FCM / APNs)      │
                └─────────────────────────────┘
* 오피스 탭: 판매원(users.roles 에 'distributor' 포함)에게만 표시
```

---

## 4. 화면 구성 (정보 구조)

### 4-1. 하단 탭

| 회원 종류 | 탭 (왼쪽부터) |
|---|---|
| 로그인 전 | 홈 · 카테고리 · 장바구니 · 마이(로그인 안내) — 둘러보기만, 구매는 회원만 |
| 소비자 회원 | 홈 · 카테고리 · 장바구니 · 마이 |
| 판매원 | 홈 · 카테고리 · 장바구니 · **오피스** · 마이 |

### 4-2. 화면 목록

| ID | 화면 | 만드는 쪽 | 웹 주소(웹 화면일 때) | 비고 |
|---|---|---|---|---|
| APP-01 | 시작 화면 | 네이티브 | | 버전 확인 → 강제 업데이트 안내 |
| APP-02 | 처음 안내 · 알림 권한 | 네이티브 | | 주문·배송 알림 / 광고 알림 **따로** 동의 |
| APP-03 | 로그인 | 네이티브 | | 판매원: 아이디·비밀번호 / 소비자 회원: 휴대폰 인증 |
| APP-04 | 생체인증 설정 | 네이티브 | | Face ID·지문으로 다음부터 빠른 로그인 |
| APP-05 | 홈 | 웹 | `/` | 배너·추천 상품. 웹 머리글·하단 메뉴는 앱에서 숨김 |
| APP-06 | 카테고리·검색 | 웹 | `/c/{분류}` · `/search` | |
| APP-07 | 상품 상세 | 웹 | `/p/{번호}` | [공유] → 네이티브 공유 시트(추천코드 붙은 링크) |
| APP-08 | 장바구니·주문·결제 | 웹 | `/cart` → `/checkout` | PG 결제창, 카드사 앱 호출 처리(9장) |
| APP-09 | 마이 | 웹 | `/my` | 주문내역·배송조회·반품·찜 |
| APP-10 | 오피스 홈 | 웹 | `/office` | 판매원만. 실적·수당 요약 |
| APP-11 | 내 링크·QR | 네이티브 | | 추천 링크 / 개인몰 주소 QR 크게 보기, 공유 |
| APP-12 | 출금 신청 | 웹 + 네이티브 확인 | `/office/withdraw` | 신청 직전 **생체인증 한 번 더** (서버 인증번호는 그대로) |
| APP-13 | 알림함 | 네이티브 | | 받은 푸시 목록, 누르면 해당 화면으로 |
| APP-14 | 앱 설정 | 네이티브 | | 알림 종류별 켜기/끄기, 생체인증, 캐시 지우기, 버전, **회원 탈퇴** |
| APP-15 | 인터넷 끊김 | 네이티브 | | 다시 시도 |
| APP-16 | 간편 가입 (딥링크 진입) | 웹 | `/r/{추천코드}` · 개인몰 | 링크로 앱이 열리면 추천인 자동 입력 |

---

## 5. 앱이 직접 하는 기능 (네이티브 기능)

| 기능 | 쓰는 곳 | 사용 부품(Expo) | 주의 |
|---|---|---|---|
| 푸시 알림 | 주문·배송, 수당 적립, 출금 처리, 공지 | expo-notifications (FCM·APNs) | 광고 알림은 별도 동의, 밤 9시~아침 8시 광고 발송은 추가 동의 필요(정보통신망법, 확인 필요) |
| 딥링크 (링크로 앱 열기) | `/r/{코드}`, `/p/{번호}`, `/s/{판매자}`, 개인몰 `{아이디}.sogaebank.com` | 유니버설 링크(iOS)·앱 링크(안드로이드) | 서버에 `apple-app-site-association`, `assetlinks.json` 올림. 앱 없으면 웹으로 열림 |
| 생체인증 | 빠른 로그인, 출금 신청 확인 | expo-local-authentication | 생체정보는 휴대폰 밖으로 안 나감. 실패 시 비밀번호·휴대폰 인증으로 |
| 안전 저장 | 로그인 유지 토큰 | expo-secure-store | 일반 저장소(AsyncStorage)에 토큰 저장 금지 |
| 공유 | 상품·추천 링크·카드뉴스 | react-native Share | 링크에 `?ref=추천코드` 자동 |
| QR 보기·스캔 | 내 추천 QR / 다른 회원 QR 스캔해 가입 | react-native-qrcode-svg, expo-camera | 카메라 권한은 스캔 누를 때만 요청 |
| 강제 업데이트 | 규칙·보안 수정 시 | 서버 `GET /api/app/version` | 최소 버전 미만이면 스토어로 안내 |
| 앱 아이콘 숫자 | 안 읽은 알림 수 | expo-notifications | |

---

## 6. 서버에 추가할 것

### 6-1. API (앱 전용 5개, 나머지는 웹 API 그대로)

| API | 하는 일 |
|---|---|
| `POST /api/app/devices` | 푸시 토큰 등록(로그인 시) · `DELETE /api/app/devices/:id` 로그아웃 시 삭제 |
| `GET /api/app/version?platform=ios` | 최신·최소 버전, 스토어 주소 |
| `POST /api/auth/app-token` | 앱 로그인 → 접근 토큰(15분) + 갱신 토큰(30일) 발급 |
| `POST /api/auth/app-handoff` | 앱 토큰 → **1회용 코드(60초)** 발급. 웹 화면이 `/auth/handoff?code=`로 열리면 서버가 웹 로그인 쿠키를 심음 |
| `GET /api/notifications` · `PATCH /api/notifications/prefs` | 알림함 목록, 종류별 수신 설정 |

### 6-2. 데이터 구조 (schema.sql 에 추가할 안)

```sql
-- 앱 설치 기기와 푸시 토큰
CREATE TABLE app_devices (
  id            BIGSERIAL PRIMARY KEY,
  tenant_id     BIGINT NOT NULL,
  user_id       BIGINT NOT NULL REFERENCES users(id),
  platform      TEXT NOT NULL CHECK (platform IN ('IOS','ANDROID')),
  push_token    TEXT NOT NULL,
  app_version   TEXT NOT NULL,
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at    TIMESTAMPTZ,                    -- 로그아웃·탈퇴 시
  UNIQUE (tenant_id, push_token)
);

-- 알림 종류별 수신 동의 (광고는 동의 일시를 반드시 남김)
CREATE TABLE notification_prefs (
  user_id       BIGINT PRIMARY KEY REFERENCES users(id),
  order_ship    BOOLEAN NOT NULL DEFAULT true,  -- 주문·배송 (거래 정보)
  bonus         BOOLEAN NOT NULL DEFAULT true,  -- 수당·출금 (판매원)
  marketing     BOOLEAN NOT NULL DEFAULT false, -- 광고성 정보
  marketing_night BOOLEAN NOT NULL DEFAULT false,
  marketing_agreed_at TIMESTAMPTZ,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 보낸 알림 (알림함 + 발송 기록)
CREATE TABLE notifications (
  id          BIGSERIAL PRIMARY KEY,
  tenant_id   BIGINT NOT NULL,
  user_id     BIGINT NOT NULL REFERENCES users(id),
  kind        TEXT NOT NULL CHECK (kind IN ('ORDER','SHIP','BONUS','WITHDRAW','NOTICE','MARKETING')),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  link        TEXT,                              -- 누르면 열 앱 안 주소 (/p/101 등)
  sent_at     TIMESTAMPTZ,
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 앱 버전 관리 (강제 업데이트)
CREATE TABLE app_versions (
  platform     TEXT PRIMARY KEY CHECK (platform IN ('IOS','ANDROID')),
  latest       TEXT NOT NULL,
  minimum      TEXT NOT NULL,
  store_url    TEXT NOT NULL,
  message      TEXT
);
```

### 6-3. 모바일 웹에서 고칠 것

1. 앱 안에서 열렸는지 알기: 앱이 User-Agent 끝에 `SogaebankApp/1.0 (ios)` 를 붙임 → 웹은 머리글·하단 메뉴·"홈 화면에 설치" 안내를 숨김.
2. 화면 위아래 안전 영역(노치) 여백 처리.
3. 웹 안의 [공유] 버튼은 앱이면 브리지로 네이티브 공유 호출, 웹이면 기존 방식.
4. 앱에서 숨길 메뉴: 유료회원 결제·포인트 충전 버튼(7장), 판매자센터·관리자 링크.

---

## 7. 스토어 심사·법률 위험과 대응

| 위험 | 내용 | 대응 |
|---|---|---|
| 다단계·추천 보상 앱 심사 | 애플·구글 정책에 다단계·추천 보상 관련 제한이 있는지 **확인 필요** | ① 앱 설명·스크린샷에 "돈 버는 앱" 표현 금지, 쇼핑몰 중심으로 ② 다단계판매업 등록증·공제조합 계약서 준비 ③ 심사용 테스트 계정 2개(소비자·판매원) 제공 ④ 거절 시 대안 B(몰 앱만, 오피스는 웹) |
| 웹 감싸기 거절 | 애플 4.2 최소 기능 (확인 필요) | 네이티브 탭·생체인증·푸시·QR·알림함으로 앱다운 기능 확보 |
| 인앱결제(앱 내 결제) 강제 | 실물 상품은 PG 결제 가능. **유료회원 150만 원·포인트 충전**은 "디지털 상품·자격"으로 볼 여지가 있음 (확인 필요) | 1차 앱에서 결제 기능 제외 → 웹에서 처리. 앱 안에서 웹 결제로 유도하는 문구·링크 규정도 확인 필요 |
| 회원 탈퇴 | 애플은 앱 안에서 계정 삭제 기능 요구, 구글은 탈퇴 안내 주소 요구 (확인 필요) | APP-14에 [회원 탈퇴]. 수당·출금 남은 경우 처리 순서 안내 |
| 개인정보 표시 | 애플 개인정보 라벨, 구글 데이터 보안 양식 | 수집 항목 표: 이름·휴대폰·주소·계좌(판매원)·기기 토큰 |
| 광고 푸시 | 정보통신망법: 사전 동의, (광고) 표기, 야간 별도 동의, 2년마다 동의 확인 (확인 필요) | notification_prefs 에 동의 일시 저장, 발송 서버가 시간·동의 검사 |

---

## 8. 앱 폴더 구조와 예시 코드

### 8-1. 폴더 구조

```text
sogaebank-app/
├─ app.config.ts            # 앱 이름, 번들 ID(com.sogaebank.app), 딥링크 도메인
├─ eas.json                 # 빌드·배포 설정 (EAS)
├─ src/
│  ├─ navigation/Tabs.tsx    # 하단 탭 (판매원이면 오피스 탭 추가)
│  ├─ screens/               # Splash, Login, Biometric, Inbox, Settings, MyQR, Offline
│  ├─ web/SgbWebView.tsx     # 웹 화면 + 브리지
│  ├─ auth/session.ts        # 토큰 저장·갱신·handoff
│  ├─ push/register.ts       # 푸시 권한·토큰 등록
│  └─ lib/api.ts             # 서버 호출
└─ assets/                  # 아이콘, 시작 화면
```

### 8-2. 웹 화면 + 브리지 (허용한 주소·메시지만 처리)

```tsx
// src/web/SgbWebView.tsx
import { WebView } from 'react-native-webview';
import { Share, Linking } from 'react-native';
import * as LocalAuth from 'expo-local-authentication';

const ORIGIN = 'https://sogaebank.com';
const isOurs = (url: string) => url.startsWith(ORIGIN + '/') || /^https:\/\/[a-z0-9-]+\.sogaebank\.com\//.test(url);

export function SgbWebView({ path, onLogout }: { path: string; onLogout: () => void }) {
  const ref = useRef<WebView>(null);
  const reply = (id: string, ok: boolean) =>
    ref.current?.injectJavaScript(`window.sgbApp && window.sgbApp._reply(${JSON.stringify(id)}, ${ok}); true;`);

  return (
    <WebView
      ref={ref}
      source={{ uri: ORIGIN + path }}
      applicationNameForUserAgent="SogaebankApp/1.0"
      sharedCookiesEnabled
      onShouldStartLoadWithRequest={(req) => {
        if (isOurs(req.url) || req.url.startsWith('about:')) return true;
        // PG·카드사 앱 호출(intent://, ispmobile:// 등)과 외부 사이트는 밖으로
        Linking.openURL(req.url).catch(() => {});
        return false;
      }}
      onMessage={async (e) => {
        if (!isOurs(e.nativeEvent.url)) return;           // 다른 사이트의 메시지는 무시
        let m: { id: string; type: string; url?: string; text?: string };
        try { m = JSON.parse(e.nativeEvent.data); } catch { return; }
        switch (m.type) {
          case 'share':   await Share.share({ message: `${m.text ?? ''} ${m.url ?? ''}`.trim() }); return reply(m.id, true);
          case 'confirmBiometric': {
            const r = await LocalAuth.authenticateAsync({ promptMessage: '출금 신청 확인' });
            return reply(m.id, r.success);
          }
          case 'logout':  return onLogout();
        }
      }}
    />
  );
}
```

### 8-3. 로그인 넘겨주기 (앱 → 웹 화면)

```ts
// src/auth/session.ts
import * as SecureStore from 'expo-secure-store';
export async function openWebWithSession(path: string) {
  const access = await getFreshAccessToken();              // 만료 시 갱신 토큰으로 재발급
  const r = await fetch(`${ORIGIN}/api/auth/app-handoff`, { method: 'POST', headers: { Authorization: `Bearer ${access}` } });
  const { code } = await r.json();                         // 60초, 1회용
  return `/auth/handoff?code=${code}&next=${encodeURIComponent(path)}`; // next 는 같은 사이트 주소만 허용
}
export const saveRefresh = (t: string) => SecureStore.setItemAsync('sgb_refresh', t);
```

### 8-4. 웹 쪽 브리지 (앱이 아니면 기존 동작)

```js
// 모바일 웹 공통 스크립트
window.sgbApp = {
  on: /SogaebankApp\//.test(navigator.userAgent),
  _wait: {},
  call(type, data = {}) {
    if (!this.on) return Promise.resolve(null);
    const id = Math.random().toString(36).slice(2);
    window.ReactNativeWebView.postMessage(JSON.stringify({ id, type, ...data }));
    return new Promise(res => (this._wait[id] = res));
  },
  _reply(id, ok) { this._wait[id]?.(ok); delete this._wait[id]; },
};
// 예: 출금 신청 직전
// if (sgbApp.on && !(await sgbApp.call('confirmBiometric'))) return;
```

---

## 9. 단계별 실행 절차 (약 8주, 추정)

| 주 | 단계 | 할 일 | 끝난 기준 |
|---|---|---|---|
| 0 | 준비 | 애플·구글 개발자 계정(법인), 번들 ID, 아이콘, 스토어 정책 최신 확인, 웹 오픈 완료 | 계정 승인, 정책 확인표 작성 |
| 1~2 | 껍데기 | Expo 프로젝트, 하단 탭, 웹 화면 연결, User-Agent·안전 영역, 인터넷 끊김 화면 | 몰·마이·오피스가 앱 안에서 열림 |
| 3~4 | 로그인·보안 | app-token·handoff API, 안전 저장, 생체인증, 출금 확인, 로그아웃 시 토큰·푸시 삭제 | 앱 재실행 시 자동 로그인, 출금 전 생체 확인 |
| 5 | 알림 | 푸시 등록·발송(주문·배송·수당·출금), 알림함, 수신 설정, 광고 동의 기록 | 주문하면 판매원·구매자에게 알림 도착 |
| 6 | 링크·공유 | 딥링크(유니버설·앱 링크), 공유 시트, QR 보기·스캔 | 카톡으로 받은 `/r/kim01` 누르면 앱 가입 화면 |
| 7 | 결제·검수 | PG 결제창·카드사 앱 왕복 테스트(아이폰·안드로이드 각 카드사), 회원 탈퇴, 강제 업데이트 | 카드사 앱 갔다 와도 결제 완료 |
| 8 | 제출 | TestFlight·플레이 내부 테스트, 스크린샷·설명·개인정보 표시, 심사 제출 | 심사 통과 (거절 시 7장 대응) |

---

## 10. 예상 비용·자원 (추정, 확인 필요)

| 항목 | 금액·자원 | 비고 |
|---|---|---|
| 애플 개발자 계정 | 연 99달러 | 법인 가입은 D-U-N-S 번호 필요, 발급 수 주 걸릴 수 있음 |
| 구글 플레이 개발자 계정 | 1회 25달러 | |
| 빌드 서비스 (EAS) | 무료 단계로 시작 가능, 유료 월 요금제 있음 | 맥 컴퓨터 없이 아이폰 빌드 가능 |
| 푸시 (FCM·APNs) | 무료 | |
| 인력 | 앱 개발자 1명 × 8주 + 웹 개발자 일부 + 테스트 휴대폰(아이폰 1, 안드로이드 2) | 외주 시 견적 따로 |
| 심사 기간 | 애플 보통 수일, 거절 시 추가 | 다단계 업종은 더 길 수 있음 |

---

## 11. 발생할 수 있는 문제와 해결

| 문제 | 원인 | 해결 |
|---|---|---|
| 결제 중 카드사 앱 갔다 오면 결제 실패 | WebView가 `intent://`, `ispmobile://` 등을 못 엶 | 8-2처럼 외부 주소는 `Linking.openURL`, 안드로이드 `intent://` 해석, iOS `LSApplicationQueriesSchemes`에 카드사 목록 등록. PG사 앱 연동 가이드 따름 |
| 앱에서는 로그인됐는데 웹 화면은 로그아웃 | 쿠키가 공유되지 않음 | handoff 1회용 코드 방식(8-3), `sharedCookiesEnabled` |
| 애플 심사 거절 (최소 기능) | 웹 감싸기로 판단 | 네이티브 기능 보강, 심사 메모에 기능 목록 적기 |
| 애플 심사 거절 (다단계·결제) | 정책 해석 | 대안 B: 몰 앱만 먼저, 오피스·유료회원은 웹 |
| 푸시가 안 옴 | 권한 거부, 토큰 만료, iOS 인증서 | 설정 화면에서 권한 상태 표시, 로그인마다 토큰 갱신 등록 |
| 링크 눌러도 앱 대신 웹이 열림 | 도메인 인증 파일 누락 | `/.well-known/apple-app-site-association`, `assetlinks.json` 확인 |
| 규칙 수정했는데 앱에 안 바뀜 | 앱 캐시 | 웹 화면이라 서버만 고치면 됨. 네이티브 부분 수정은 강제 업데이트 |

---

## 12. 테스트 체크리스트

- [ ] 소비자 회원 로그인 → 오피스 탭 **안 보임** / 판매원 로그인 → 보임
- [ ] 앱 종료 후 다시 열기 → 자동 로그인, 30일 지나면 다시 로그인
- [ ] 생체인증 실패 3번 → 비밀번호·휴대폰 인증으로 넘어감
- [ ] 출금 신청: 생체 확인 + 서버 인증번호 둘 다 거침, 관리자 2인 승인 그대로
- [ ] 결제: 카드(앱카드·ISP), 간편결제, 가상계좌 — 아이폰·안드로이드 각각
- [ ] `/r/kim01` 링크로 앱 열림 → 간편 가입 추천인 자동 입력
- [ ] 상품 공유 링크에 `?ref=내코드` 붙음
- [ ] 푸시: 주문(구매자), 새 주문(판매자는 웹), 수당 적립(아침 시간), 출금 승인
- [ ] 광고 알림: 동의 안 하면 안 옴, 밤 9시~아침 8시 야간 동의 없으면 안 옴
- [ ] 인터넷 끊김 → 끊김 화면 → 다시 연결되면 원래 화면
- [ ] 회원 탈퇴 → 토큰·푸시 삭제, 남은 수당 안내
- [ ] 앱 안에서 유료회원 결제·포인트 충전 버튼이 **보이지 않음**
- [ ] 다른 사이트를 앱 안에서 열었을 때 브리지 메시지 무시됨

---

## 13. 운영·보안 주의

1. 브리지는 **우리 도메인에서 온 메시지만**, 정해진 종류만 처리합니다. 웹 화면에서 임의 명령을 실행하게 만들지 않습니다.
2. 토큰은 안전 저장소에만. 갱신 토큰은 기기마다 따로, 로그아웃·탈퇴·비밀번호 변경 시 모두 폐기합니다.
3. 돈이 움직이는 일(출금·계좌 변경)은 앱 생체인증과 **별개로** 서버 인증번호·2인 승인을 그대로 둡니다. 생체인증은 편의 기능일 뿐입니다.
4. 앱 버전별 접속 수를 기록하고, 오래된 버전은 강제 업데이트로 정리합니다.
5. 판매자센터·관리자는 앱에 넣지 않습니다. 넣더라도 관리자는 별도 앱·별도 기기 등록이 필요합니다.

---

## 14. 정해야 할 것

| # | 질문 | 추천 |
|---|---|---|
| 1 | 앱 1개(몰+오피스 탭) vs 몰 앱만 | 앱 1개, 거절 시 몰 앱만 |
| 2 | 앱 이름·아이콘 | "소개뱅크" + 초록 바탕 로고 |
| 3 | 유료회원 결제·포인트 충전을 앱에 넣을지 | 1차 제외, 정책 확인 후 결정 |
| 4 | 판매자센터 앱 지원 | 제외 (웹 모바일 화면으로 충분) |
| 5 | 개발 방식 (직접·외주) | 기존 웹 개발사가 함께 하면 handoff·브리지 맞추기 쉬움 |
