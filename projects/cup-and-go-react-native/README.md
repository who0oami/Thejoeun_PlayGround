# Cup & Go · 카페 주문 앱

**개인 프로젝트 · 유지현 [@who0oami](https://github.com/who0oami) · 기획, 고객 앱, 주문 API, 관리 웹, 테스트**

카페에서 손님과 직원 양쪽의 주문 과정을 경험했습니다. 이를 바탕으로 결제 직후 연결이 끊긴 상황을 설계의 출발점으로 삼았습니다. 손님은 다시 시도할 수 있어야 하고, 직원에게는 만들 음료가 한 번만 접수돼야 합니다.

**[주문과 모의 결제 직접 해보기](https://who0oami.github.io/cup-go/)** · [시연 영상 (2분 15초)](https://who0oami.github.io/assets/cup-go-v62/roles-demo.mp4?v=2) · [포트폴리오](https://who0oami.github.io/projects.html#cup) · [테스트 결과 (19개 통과)](https://github.com/who0oami/Thejoeun_PlayGround/actions/runs/48278512970/job/148214529764)

**V6.2** · React Native · Expo · TypeScript · Node.js · SQLite

## V6.2 실행 화면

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

웹 체험판 장바구니에서 **승인 후 응답 끊김**을 선택하고 모의 결제를 해 보세요. 같은 요청으로 다시 시도해도 **주문 내역**에는 한 건만 남습니다. **매장 체험**에서 주문을 취소하면 환불 내역도 확인할 수 있습니다.

웹 체험판은 원본의 메뉴와 주문 검증 코드를 사용합니다. 회원가입 없이 이용할 수 있고, 주문은 현재 탭에만 저장합니다. [체험판 소스 코드](https://github.com/who0oami/who0oami.github.io/tree/main/cup-go)

아래 서버와 SQLite 설명은 원본 앱(Expo 웹) 기준입니다. 결제와 환불은 모두 모의로 처리합니다.

## 주문 한 건이 세 화면에 보이기까지

```mermaid
flowchart TD
    C["고객 앱 · React Native와 Expo"] -->|주문과 모의 결제| A["Node.js API"]
    S["매장 웹"] -->|제조 상태 변경과 취소| A
    B["보안 관리자 웹"] -->|영수증 검증과 감사 기록 조회| A
    A --> D["서버 SQLite · 주문과 결제 기록"]
    C --> L["기기 장바구니 · SQLite 또는 웹 저장소"]
```

저는 고객의 재시도와 매장의 취소를 따로 다뤘습니다. 같은 주문을 다시 보내면 기존 주문을 돌려주고, 취소가 끝난 주문에 다시 취소 요청이 오면 기존 환불 번호를 유지합니다. 아래 흐름은 로컬 서버에 연결한 원본 앱 기준입니다.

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

## 결제 버튼을 다시 눌렀을 때

에스프레소 두 잔이 매장에 접수된 직후 연결이 끊기면 손님은 주문이 들어갔는지 알기 어렵습니다. 이때 손님이 결제 버튼을 다시 눌러도 같은 주문이 한 번 더 들어가지 않도록 했습니다.

앱은 결제 전에 메뉴와 수량, 요청 ID를 기기에 저장합니다. 서버 응답을 받지 못해 같은 메뉴와 수량으로 다시 시도할 때는 이전 ID를 그대로 씁니다.

서버는 고객 ID와 요청 ID로 기존 주문을 찾습니다. 메뉴와 수량까지 일치하면 기존 주문 번호와 결제 번호를 돌려줍니다. SQLite에서도 `UNIQUE(client_id, request_id)`로 중복 저장을 막았습니다.

[요청 ID 생성과 재사용](src/services/cart-api.ts) · [장바구니 처리](src/context/cart-context.tsx) · [주문 API](scripts/mock-api.mjs)

## 주문과 취소 테스트

에스프레소 두 잔(7,600원)을 기준으로 API에 직접 요청을 보내 확인했습니다.

| 요청 | 결과 |
| --- | --- |
| 결제 금액을 7,599원으로 변경 | `409` · 주문 0건 |
| 7,600원으로 주문한 뒤 같은 요청을 한 번 더 전송 | 첫 요청 `201`, 재시도 `200` · 주문 1건, 주문 번호와 결제 번호 모두 동일 |
| 같은 요청 ID로 수량을 두 잔에서 한 잔으로 변경 | `409` · 수량은 두 잔 그대로 |
| 이미 취소한 주문을 다시 취소 | `409` · 처음 발급한 환불 번호 유지 |

결제가 거절돼도 장바구니는 비우지 않습니다. 결제 후 매장에서 주문을 취소하면 서버는 주문 상태와 전액 환불 내역을 한 번의 `UPDATE`로 저장합니다.

[결제와 취소](tests/auth.test.mjs) · [서버 재시작 후 주문 보존](tests/server-sqlite.test.mjs) · [관리자 권한 구분](tests/security-v62.test.mjs)

## 화면별 기능과 코드

| 화면 | 기능 |
| --- | --- |
| 고객 앱 | 메뉴 검색, 계정별 [장바구니](src/app/cart.tsx), 모의 결제, [주문·환불 내역](src/app/orders.tsx) 조회 |
| [매장 웹](admin-web/app.js) | 접수 → 제조 중 → 픽업 준비 → 완료, 주문 취소 사유 입력, 매출 집계 |
| [보안 관리자 웹](security-web/app.js) | 결제·환불 영수증 서명 검증, 감사 로그 조회 |

장바구니는 기기마다 따로 저장합니다. [iOS·Android](src/services/cart-storage.native.ts)는 SQLite, [웹](src/services/cart-storage.ts)은 AsyncStorage를 씁니다. 주문과 결제 내역은 서버의 SQLite에 저장합니다.

<details>
<summary>직접 실행하기 · Node.js 26, npm</summary>

`feature/cup-and-go-auth` 브랜치에서 저장소 최상위 폴더로 이동한 뒤 실행합니다.

```bash
cd projects/cup-and-go-react-native
npm ci
```

기존 DB를 쓴다면 서버를 끈 상태에서 `data/demo-orders.db`를 먼저 백업하세요. 테스트 계정만 사용하고 키와 비밀번호는 저장소에 올리지 마세요.

첫 번째 터미널에서 아래 환경 변수를 설정한 뒤 `npm run api`를 실행합니다.

| 환경 변수 | 설정값 |
| --- | --- |
| `CUP_AUTH_KEY` | 무작위 32바이트를 64자리 16진수로 변환한 값. 기존 DB를 다시 열 때는 같은 키 사용 |
| `CUP_ADMIN_EMAIL`, `CUP_ADMIN_PASSWORD` | 매장 관리자용 이메일과 12~128자 비밀번호 |
| `CUP_SECURITY_EMAIL`, `CUP_SECURITY_PASSWORD` | 보안 관리자용 이메일(매장 계정과 구분)과 12~128자 비밀번호 |
| `CUP_EMAIL_MODE` | `console`로 설정하면 인증 코드가 첫 번째 터미널에 표시됨 |

두 번째 터미널에서 같은 프로젝트 폴더로 이동해 `npm run web`을 실행합니다. 고객 계정으로 가입한 뒤 메뉴를 담고 모의 결제를 진행합니다.

첫 번째 터미널에 나온 API 주소를 브라우저에 붙여 넣습니다. 주소 끝의 `/menu`를 `/admin`으로 바꾸면 매장 화면이, `/security`로 바꾸면 보안 관리자 화면이 열립니다.

</details>

<details>
<summary>자동 테스트와 개발 기록</summary>

```bash
npm run check
npm run test:sqlite
```

GitHub Actions에서 타입 검사와 린트, 테스트 19개가 모두 통과했습니다. 두 번째 명령은 전체 테스트 중 SQLite 관련 4개를 따로 실행합니다.

iOS·Android 실기기에서는 주문부터 환불까지 전 과정을 아직 확인하지 않았습니다.

[주문 상태 관리](docs/v3-order-lifecycle.md) · [계정 도입](docs/auth-v4.md) · [모의 결제](docs/payment-v5.md) · [역할별 권한](docs/security-v62.md)

</details>

페이타랩의 React Native 개발 인턴 공고를 참고해 시작한 개인 프로젝트입니다. 페이타랩·패스오더와 제휴 관계는 없습니다.
