# Cup & Go — React Native + SQLite Cafe Order Demo

페이타랩 React Native 앱 개발 인턴 JD를 참고해 제작한 **독립 학습·포트폴리오용 카페 주문 앱**입니다. 패스오더/페이타랩과 제휴 관계가 없고, **실제 매장 주문·결제·개인정보 수집은 하지 않습니다.**

## V2 개선 브랜치

- 목록·상세 화면의 로딩/오류/빈 상태 UI를 공용 ScreenStatus로 분리하고 검색 초기화 추가.
- 검색·카테고리 필터를 순수 함수로 분리하고 테스트 추가.
- 장바구니 재로딩 중 작업 중복 방지 및 상세 화면의 로컬 저장 오류 복구 보완.
- [컴포넌트 카탈로그](docs/component-catalog.md), [SwiftUI 비교 실습](docs/migration-exercise.md), [양 플랫폼 실행 및 QA 기록](docs/v2-validation.md).
- V2 전체 타입 검사·실제 네이티브 빌드·실행 영상은 아직 미검증/미첨부. 기존 서버 및 저장 구조는 유지.

## 저장 방식: 모바일 SQLite + 서버 SQLite

```text
iOS / Android (Expo + React Native)
 ├─ expo-sqlite: cup-and-go.db
 │   └─ cart_items (메뉴 스냅샷, 수량)      ← 앱 재시작·오프라인에도 유지
 ├─ AsyncStorage
 │   └─ 익명 데모 ID, 주문 재시도 키         ← 결제/개인정보 없음
 └─ HTTP GET /menu, POST /orders
                       │
                       ▼
      Node.js 개발용 API + SQLite (data/demo-orders.db)
        ├─ orders                           ← 주문 기록, 가격 재계산
        └─ server_cart_items                ← REST CRUD 학습용, 앱에서는 미사용
```

웹에서는 **AsyncStorage 저장소를 대체 구현**으로 사용합니다. `expo-sqlite`는 iOS/Android 기기용이고, 웹의 SQLite WASM/보안 헤더 추가 설정은 이번 범위에서 제외했습니다.

- **장바구니:** `src/services/cart-storage.native.ts`가 로컬 SQLite에 읽기·추가·수정·삭제를 수행합니다. 네트워크 없이 장바구니 화면을 열 수 있습니다. 단, *메뉴 목록을 서버에서 새로 받아오는 기능은 네트워크가 필요합니다.*
- **주문 등록:** 주문하기를 누르면 `POST /orders`로 메뉴 ID와 수량만 보내고, **서버가 신뢰할 수 있는 메뉴 가격으로 총액을 다시 계산**합니다. 성공하면 기기 장바구니만 비웁니다. 실패하면 장바구니는 남아 있습니다.
- **재시도:** 주문 요청별 ID를 기기에 저장하고 서버 `UNIQUE(client_id, request_id)`로 중복 등록을 방지합니다.
- **주의:** 앱 삭제/데이터 초기화 시 기기 SQLite가 삭제됩니다. 기기 변경 시 자동 동기화되지 않습니다. 테스트용 익명 ID는 실제 사용자 인증이 아니므로 실제 매장 운영·결제에는 사용할 수 없습니다.

## 기능

| 화면 | 기능 |
| --- | --- |
| 메뉴 | `GET /menu`, 비동기 요청 및 로딩·503 오류·재시도, 메뉴 검색/분류 |
| 상세 | Expo Router 동적 화면, 수량 선택, 로컬 SQLite에 추가 |
| 장바구니 | 기기 SQLite 불러오기, 수량 수정/삭제/전체 비우기, 합계 계산, 주문 `POST` |

**기술:** Expo SDK 58 · TypeScript · React Native · Expo Router · `useState` · `useEffect` · Context API · `expo-sqlite` · AsyncStorage · Node.js `node:sqlite` · HTTP/REST.

## 실행 (Mac에서)

**필요:** Node.js 22.13 이상 / npm / iOS Simulator(Xcode), Android Emulator(Android Studio) 또는 Expo Go. Node.js 22의 `node:sqlite`는 실험적 기능이므로 실행 중 경고가 출력될 수 있습니다. 장기 운영용 서버에는 안정적으로 지원되는 런타임/DB 라이브러리를 권장합니다.

```bash
npm install
```

> 이 전달본에는 업데이트 전의 낡은 lockfile을 넣지 않았습니다. 처음 `npm install`을 실행하면 현 Expo 의존성과 `expo-sqlite`를 받아 새 `package-lock.json`이 생성됩니다. 저장소에 올릴 때 해당 lockfile도 함께 커밋하세요.

터미널 1 (서버):

```bash
npm run api
# http://localhost:4000/health
# http://localhost:4000/menu
```

터미널 2 (앱):

```bash
npm start
# i : iOS Simulator
# a : Android Emulator
# w : 웹 (AsyncStorage 폴백)
```

### 실기기 / Expo Go

`.env.example`을 `.env`에 복사한 뒤 Mac의 로컬 IP를 지정합니다. 휴대폰과 Mac이 같은 Wi-Fi에 있어야 하고, 개발 서버 포트 4000이 허용돼야 합니다.

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.0.10:4000
```

Android Emulator는 기본값 `10.0.2.2:4000`, iOS Simulator와 웹은 기본값 `localhost:4000`을 사용합니다. 이 예제는 로컬 HTTP로만 실행합니다. **실제 배포 시에는 HTTPS, 사용자 인증, 서버 검증과 적절한 접근 제어가 필수**입니다.

## API 명세

| 요청 | 기능 | 앱 사용 여부 |
| --- | --- | --- |
| `GET /menu` | 메뉴 조회 (`?fail=1`로 503 테스트) | 예 |
| `POST /orders` | 주문 기록 저장 (`requestId`, `items`) | 예 |
| `GET /orders` | 해당 익명 ID의 데모 주문 조회 | 테스트용 |
| `GET /cart` | 서버 측 별도 연습용 장바구니 조회 | 아니요 |
| `POST /cart/items` | 서버 장바구니 추가 | 아니요 |
| `PATCH /cart/items/:id` | 서버 장바구니 수량 수정 | 아니요 |
| `DELETE /cart/items/:id` | 서버 장바구니 항목 삭제 | 아니요 |
| `DELETE /cart/items` | 서버 장바구니 전체 삭제 | 아니요 |

`/cart` API는 이전 REST CRUD 학습용으로 남아 있고 **사용자의 기기 SQLite 장바구니와 동기화되지 않습니다.** 주문하기는 오직 기기 장바구니 항목을 `POST /orders`에 보냅니다.

예시:

```bash
curl http://localhost:4000/menu
curl -X POST http://localhost:4000/orders \
  -H 'Content-Type: application/json' \
  -H 'X-Demo-Client-Id: demo_user_123456' \
  -d '{"requestId":"req_unique_123456","items":[{"itemId":"americano","quantity":2}]}'
```

메뉴 ID는 `GET /menu` 실제 응답으로 확인하세요.

## 검증

서버와 SQLite SQL 테스트는 외부 패키지 없이 실행할 수 있습니다.

```bash
npm run test:sqlite
```

전체 Expo 검증은 `npm install` 이후 가능합니다.

```bash
npm run typecheck
npm run lint
npm test
npx expo export --platform web
```

이 환경에서는 **서버 SQLite·SQL 구문 테스트 및 TS 파싱**까지 수행했습니다. npm 레지스트리에 접근할 수 없어 Expo 의존성 설치, TypeScript 전체 타입 검사, 웹 번들 생성과 **iOS/Android 시뮬레이터 실행은 아직 완료하지 못했습니다.** 문서의 QA 체크리스트로 본인의 Mac에서 확인 후 결과를 기록해야 합니다.

## 폴더

```text
src/app/                       메뉴 / 상세 / 장바구니 3화면
src/context/cart-context.tsx   화면 간 장바구니 상태 공유
src/services/cart-storage.native.ts   iOS/Android SQLite
src/services/cart-storage.ts   웹 AsyncStorage 폴백
src/services/cart-sql.ts       기기 SQLite 공통 SQL 구문
src/services/cart-api.ts       POST 주문·재시도 ID
scripts/mock-api.mjs           로컬 Node + SQLite 서버
tests/server-sqlite.test.mjs   SQLite 서버 및 주문 통합 테스트
tests/cart-storage-sql.test.mjs   모바일 저장 SQL 테스트
docs/devlog-2026-11-13.md     DB 설계 변경 일지
docs/qa-checklist.md          실제 기기 QA 체크리스트
```

## MySQL로 확장하려면

실제 서비스에 회원·매장·결제·주문 상태가 추가되면 **서버 쪽만** MySQL/PostgreSQL로 교체하면 됩니다. 앱에서 직접 MySQL에 접속하거나 DB 자격 증명을 앱에 넣으면 안 됩니다. 앱은 HTTPS API만 호출하고 서버가 DB에 접근하는 구조로 유지해야 합니다.

## V3 주문 관리

고객 주문 내역 및 상세, 관리자 주문 상태 변경 및 논리 취소 기능. [실행 방법 및 권한 정책](docs/v3-order-lifecycle.md). V3 실행 및 QA 미검증.
