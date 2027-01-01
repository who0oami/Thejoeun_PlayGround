# Cup & Go | 카페 주문 앱과 매장 관리 웹

**개인 프로젝트 · 유지현 [@who0oami](https://github.com/who0oami) · 기획, 고객 앱, 주문 API, 관리 웹, 테스트**

카페에서 손님과 직원 양쪽의 주문 과정을 경험했습니다. 이를 바탕으로 결제 직후 연결이 끊긴 상황을 설계의 출발점으로 삼았습니다. 손님은 다시 시도할 수 있어야 하고, 직원에게는 만들 음료가 한 번만 접수돼야 합니다.

**React Native · Expo · TypeScript · Node.js · SQLite**

[최신 V6.2 소스와 실행 방법](https://github.com/who0oami/Thejoeun_PlayGround/tree/feature/cup-and-go-auth/projects/cup-and-go-react-native) · [세 화면 시연 영상 보기 (2분 15초)](https://who0oami.github.io/assets/cup-go-v62/roles-demo.mp4?v=2) · [포트폴리오](https://who0oami.github.io/projects.html#cup)

## V6.2 실행 화면

이 문서의 실행 화면은 [V6.2 브랜치](https://github.com/who0oami/Thejoeun_PlayGround/tree/feature/cup-and-go-auth/projects/cup-and-go-react-native) 기준입니다. 현재 브랜치의 V3 실행법은 아래에 있습니다.

바닐라 빈 라떼 한 잔을 고르고 5,200원을 모의 결제했습니다. 고객 영수증의 주문 번호 **AFD58FC9**가 매장에도 같은 금액으로 한 건 접수됐습니다.

| 1 · 추천 메뉴 | 2 · 상품 상세 | 3 · 장바구니 | 4 · 결제 완료 |
| :---: | :---: | :---: | :---: |
| ![고객 앱 홈](docs/screenshots/home.png) | ![바닐라 빈 라떼 선택](docs/screenshots/detail.png) | ![수량과 결제 수단 확인](docs/screenshots/cart.png) | ![모의 결제 후 주문 번호 확인](docs/screenshots/paid.png) |

### 매장에 들어온 같은 주문

![매장 관리 웹에 동일한 주문 번호와 라떼 한 잔이 접수된 모습](docs/screenshots/partner.png)

V6.2 고객 앱을 Expo 웹으로 빌드하고 매장 웹과 함께 로컬 Node.js API에 연결했습니다. 테스트 계정과 임시 SQLite를 사용했습니다. 실제 결제망이나 iOS·Android 실기기에서 처리한 주문은 아닙니다.

<details>
<summary>웹 체험판에서 결제 응답이 끊기는 상황 재현하기</summary>

[웹 체험판](https://who0oami.github.io/cup-go/)에서 클래식 에스프레소 두 잔을 담고 **승인 후 응답 끊김**을 선택합니다. 모의 결제 후 **같은 요청으로 다시 시도**를 누르면 기존 주문을 찾습니다.

![결제 응답이 끊긴 상태에서 재시도할 수 있는 장바구니](docs/screenshots/cafe.png)

| 같은 요청으로 찾은 영수증 | 매장 체험에 접수된 주문 한 건 |
| :---: | :---: |
| <img src="docs/screenshots/replay.png" width="270" alt="기존 주문을 찾았다는 영수증"> | ![에스프레소 두 잔이 한 주문으로 접수된 목록](docs/screenshots/store.png) |

위 세 장은 별도의 [브라우저 체험판 소스](https://github.com/who0oami/who0oami.github.io/tree/main/cup-go)를 로컬에서 실행한 화면입니다. 주문 상태는 현재 탭에만 저장됩니다.

</details>

[브라우저에서 모의 주문](https://who0oami.github.io/cup-go/) · [원본 앱과 관리 웹 시연 2분 15초](https://who0oami.github.io/assets/cup-go-v62/roles-demo.mp4?v=2)

웹 체험판은 현재 탭에서만 동작합니다. 아래 표에서 실행할 버전을 먼저 확인하세요.

| 버전 | 구현 범위 | 검증 결과 |
| --- | --- | --- |
| [V6.2 · 포트폴리오 버전](https://github.com/who0oami/Thejoeun_PlayGround/tree/feature/cup-and-go-auth/projects/cup-and-go-react-native) | 계정별 장바구니, 모의 결제·환불, 매장 매출 집계, 보안 관리자 영수증 검증 | [타입 검사·테스트 19/19·린트 통과](https://github.com/who0oami/Thejoeun_PlayGround/actions/runs/48278512970/job/148214529764) |
| V3 · 현재 브랜치 `main` | 메뉴 검색, 로컬 장바구니, 주문 내역, 매장 주문 처리와 취소 | [타입 검사·테스트 14/14 통과](https://github.com/who0oami/Thejoeun_PlayGround/actions/runs/47786027725/job/146516343603) |

영상은 V6.2의 고객 앱, 매장 웹, 보안 관리자 웹을 Expo 웹과 로컬 API로 시연합니다. 아래 실행 방법은 주문 관리까지 구현한 **V3** 기준입니다.

## 같은 주문을 다시 보내면 어떻게 될까?

```mermaid
sequenceDiagram
    participant C as 고객 앱
    participant A as 주문 API
    participant D as SQLite
    participant S as 매장 웹
    C->>C: 주문 내용과 요청 ID 저장
    C->>A: 주문 전송
    A->>D: 고객 ID와 요청 ID로 한 건 저장
    A--xC: 접수 직후 응답 끊김
    C->>A: 같은 요청 ID로 재시도
    A->>D: 기존 주문과 내용 비교
    A-->>C: 일치하면 기존 주문 번호 반환
    S->>A: 주문 목록 조회
    A-->>S: 주문 한 건 표시
```

고객 앱은 주문을 보내기 전에 요청 ID를 저장합니다. 서버는 메뉴 가격으로 합계를 다시 계산하고, 고객 ID와 요청 ID의 조합이 중복되지 않도록 SQLite에 `UNIQUE(client_id, request_id)` 제약을 둡니다.

| 확인한 상황 | 서버와 앱의 동작 |
| --- | --- |
| 주문 응답을 받지 못해 같은 요청을 다시 보냄 | 기존 주문 번호를 반환하고 주문은 1건으로 유지 |
| 같은 요청 ID에 다른 수량을 보냄 | `409` 응답, 기존 주문 유지 |
| 서버를 재시작한 뒤 같은 기기에서 주문 내역 조회 | 저장된 주문 번호와 상품 구성 유지 |
| 매장이 주문을 취소함 | 주문 기록에 취소 사유와 시각을 남기고 이후 상태 변경을 차단 |

[주문 요청 코드](src/services/cart-api.ts) · [서버와 DB](scripts/mock-api.mjs) · [주문 저장 테스트](tests/server-sqlite.test.mjs) · [상태 변경 테스트](tests/order-lifecycle.test.mjs)

## 고객 앱과 매장 웹

- **고객 앱**에서 메뉴를 검색하고 수량을 조정합니다. 서버가 주문을 접수한 뒤에만 장바구니를 비웁니다. [주문 내역 화면](src/app/orders.tsx)에서 진행 상태와 취소 사유를 확인합니다.
- **[매장 웹](admin-web/app.js)**에서 상태별로 주문을 골라 접수 → 제조 중 → 픽업 준비 → 완료 순서로 처리합니다. 고객 앱과 매장 웹은 약 5초 간격으로 주문 정보를 갱신합니다.
- **장바구니**는 [iOS·Android에서 SQLite](src/services/cart-storage.native.ts), [웹에서 AsyncStorage](src/services/cart-storage.ts)에 저장합니다. [장바구니 SQL](src/services/cart-sql.ts)은 같은 메뉴의 수량을 합치고 최대 20개로 제한합니다. 기기 간 자동 동기화는 지원하지 않습니다.

## 로컬에서 실행하기

Node.js 22.13 이상과 npm을 사용합니다. 저장소의 `projects/cup-and-go-react-native` 폴더에서 실행합니다.

터미널 1에서 패키지를 설치하고 로컬 API를 시작합니다. 매장 웹을 사용할 경우 `CUP_ADMIN_TOKEN` 환경 변수에 12자 이상의 테스트용 토큰을 먼저 설정합니다.

```bash
npm ci
npm run api
```

터미널 2에서 같은 폴더로 이동해 고객 앱을 시작합니다.

```bash
npm start
```

- `w`로 웹, `i`로 iOS 시뮬레이터, `a`로 Android 에뮬레이터를 엽니다. [매장 웹](http://localhost:4000/admin)에는 API 시작 시 설정한 토큰을 입력합니다.
- API 기본 주소는 웹·iOS 시뮬레이터에서 `http://localhost:4000`, Android 에뮬레이터에서 `http://10.0.2.2:4000`입니다. 실기기에서는 같은 네트워크에 있는 개발 PC 주소를 `EXPO_PUBLIC_API_URL`로 설정합니다.
- V3는 기기별 데모 ID와 로컬 관리자 토큰을 사용합니다. 테스트 데이터로만 실행하고 서버를 인터넷에 공개하지 마세요.

### 주요 API

| 요청 | 동작 |
| --- | --- |
| `GET /health`, `GET /menu` | 서버 상태와 메뉴 조회. `/menu?fail=1`로 503 오류 재현 |
| `POST /orders` | 요청 ID와 상품 목록으로 주문 등록 |
| `GET /orders`, `GET /orders/:id` | 현재 기기의 데모 주문 목록과 상세 정보 조회 |
| `GET /admin/orders` | 매장 주문 목록 조회 |
| `PATCH /admin/orders/:id`, `DELETE /admin/orders/:id` | 주문 상태 변경과 사유를 남기는 취소 |

서버의 `/cart`와 `/cart/items`는 별도 REST API 실습용입니다. 앱에서 사용하는 기기 장바구니와 연결되지 않습니다.

### 테스트와 검증 범위

```bash
npm run typecheck
npm test
npm run test:sqlite
npm run lint
```

[V3 자동화 기록](https://github.com/who0oami/Thejoeun_PlayGround/actions/runs/47786027725/job/146516343603)에서 타입 검사와 테스트 14개가 통과했습니다. 이후 iOS 화면 자동화는 키보드 닫기 단계에서 중단됐습니다. iOS·Android 실기기 전체 흐름은 별도 검증 대상입니다.

[주문 관리 설계](docs/v3-order-lifecycle.md) · [컴포넌트 목록](docs/component-catalog.md) · [QA 체크리스트](docs/qa-checklist.md) · [SwiftUI 비교 실습](docs/migration-exercise.md)

## 프로젝트 배경

카페에서 손님과 직원 양쪽의 주문 과정을 경험한 뒤, 페이타랩의 React Native 앱 개발 인턴 공고를 참고해 개인 학습 프로젝트로 시작했습니다. 페이타랩·패스오더와 제휴 관계가 없으며 실제 매장 주문이나 결제는 처리하지 않습니다.
