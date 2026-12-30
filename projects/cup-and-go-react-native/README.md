# Cup & Go | 카페 주문과 모의 결제

결제 직후 연결이 끊겨 고객이 같은 주문을 다시 보내도 매장에는 한 건만 접수됩니다. 고객 앱과 매장 웹에서 같은 주문 번호로 진행 상태와 취소 사유를 확인하고, 보안 관리자는 결제·환불 영수증을 검증할 수 있습니다.

**V6.2** · React Native · Expo · TypeScript · Node.js · SQLite

[세 화면 시연 영상 보기 (2분 15초)](https://who0oami.github.io/assets/cup-go-v62/roles-demo.mp4?v=2) · [포트폴리오](https://who0oami.github.io/projects.html#cup) · [자동 테스트 19/19 통과](https://github.com/who0oami/Thejoeun_PlayGround/actions/runs/48278512970/job/148214529764)

| 화면 | 구현한 기능 | 코드 |
| --- | --- | --- |
| 고객 앱 | 메뉴 검색, 계정별 장바구니, 모의 결제, 주문 상태·환불 내역 조회 | [장바구니](src/app/cart.tsx) · [주문 내역](src/app/orders.tsx) |
| 매장 웹 | 접수 → 제조 중 → 픽업 준비 → 완료, 사유를 남기는 취소, 모의 매출 집계 | [매장 관리](admin-web/app.js) |
| 보안 관리자 웹 | 결제·환불 영수증 검증과 감사 로그 조회 | [보안 관리](security-web/app.js) |

## 주문이 두 번 들어가지 않도록 한 방법

앱은 결제 요청 전에 상품 구성과 요청 ID를 기기에 저장합니다. 응답을 받지 못한 상태에서 같은 구성으로 다시 시도하면 기존 ID를 사용합니다. 서버는 SQLite의 `UNIQUE(client_id, request_id)` 제약과 저장된 상품 구성을 함께 확인합니다.

| 로컬 API에서 재현한 상황 | 확인한 결과 |
| --- | --- |
| 에스프레소 2잔의 서버 합계는 7,600원인데 7,599원으로 결제 요청 | `409` 응답, 저장된 주문 0건 |
| 7,600원으로 주문한 뒤 같은 요청을 다시 전송 | 최초 `201`, 재요청 `200`. 주문 번호와 결제 번호가 같고 주문은 1건 |
| 요청 ID를 그대로 두고 수량을 2잔에서 1잔으로 변경 | `409` 응답, 기존 주문 유지 |
| 매장에서 취소한 주문에 다시 취소 요청 | 두 번째 요청은 `409`. 최초 환불 번호 유지 |

모의 결제가 거절되면 앱은 장바구니를 유지합니다. 매장이 결제된 주문을 취소하면 서버는 주문 상태와 전액 모의 환불 내역을 한 번의 조건부 갱신으로 저장합니다.

[요청 ID 관리](src/services/cart-api.ts) · [장바구니 처리](src/context/cart-context.tsx) · [주문 API와 SQLite](scripts/mock-api.mjs) · [결제·취소 테스트](tests/auth.test.mjs)

## 검증 범위

- [GitHub Actions 결과](https://github.com/who0oami/Thejoeun_PlayGround/actions/runs/48278512970/job/148214529764)에서 Node.js 26 기준 타입 검사, 테스트 **19개**, 린트가 통과했습니다. SQLite 테스트 4개는 전체 19개에 포함되며 별도 실행에서도 통과했습니다.
- [주문 테스트](tests/server-sqlite.test.mjs)는 중복 요청과 서버 재시작 후 주문 보존을, [권한 테스트](tests/security-v62.test.mjs)는 매장과 보안 관리자의 접근 범위를 확인합니다.
- 영상은 Expo 웹과 로컬 서버에서 촬영했습니다. 결제·환불은 모두 모의 처리하며 iOS·Android 실기기 전체 흐름은 별도 검증 대상입니다.

## 로컬에서 실행하기

Node.js 26과 npm을 사용합니다. `feature/cup-and-go-auth` 브랜치의 `projects/cup-and-go-react-native` 폴더에서 실행합니다.

```bash
npm ci
npm run check
npm run test:sqlite
```

### 세 화면 실행

터미널 1에서 아래 환경 변수를 설정하고 `npm run api`를 실행합니다. 서버는 기본적으로 `127.0.0.1:4000`에서 실행됩니다.

| 환경 변수 | 설정 |
| --- | --- |
| `CUP_AUTH_KEY` | 무작위 32바이트를 64자리 16진수로 변환한 값. 같은 DB를 다시 열 때도 동일한 키 사용 |
| `CUP_ADMIN_EMAIL`, `CUP_ADMIN_PASSWORD` | 매장용 테스트 이메일과 12~128자 비밀번호 |
| `CUP_SECURITY_EMAIL`, `CUP_SECURITY_PASSWORD` | 매장과 구분되는 보안 관리자용 테스트 이메일과 12~128자 비밀번호 |
| `CUP_EMAIL_MODE` | `console`로 설정하면 외부로 메일을 보내지 않고 API 터미널에 인증 코드 출력 |

실제 고객 정보는 입력하지 마세요. 키와 비밀번호는 로컬 환경에서만 관리하고, 기존 데이터를 사용하는 경우 서버를 종료한 뒤 `data/demo-orders.db`를 백업하세요.

1. 터미널 2에서 같은 폴더로 이동해 `npm run web`을 실행합니다. 고객 계정으로 가입한 뒤 메뉴를 담고 모의 결제를 진행합니다.
2. [매장 웹](http://localhost:4000/admin)에서 주문 상태를 변경하고 고객 앱의 주문 내역과 대조합니다.
3. [보안 관리자 웹](http://localhost:4000/security)에서 해당 주문의 영수증과 감사 로그를 확인합니다.

### 저장 방식과 개발 기록

장바구니는 [iOS·Android에서는 SQLite](src/services/cart-storage.native.ts), [웹에서는 AsyncStorage](src/services/cart-storage.ts)에 계정별로 저장합니다. 주문과 모의 결제 내역은 서버 SQLite에 저장합니다. 기기 간 장바구니는 자동으로 동기화되지 않습니다.

[주문 상태 관리](docs/v3-order-lifecycle.md) · [계정 도입](docs/auth-v4.md) · [모의 결제 설계](docs/payment-v5.md) · [역할별 권한](docs/security-v62.md)

## 프로젝트 배경

카페에서 손님과 직원 양쪽의 주문 과정을 경험한 뒤, 페이타랩의 React Native 앱 개발 인턴 공고를 참고해 개인 학습 프로젝트로 시작했습니다. 페이타랩·패스오더와 제휴 관계가 없으며 실제 매장 주문이나 결제는 처리하지 않습니다.
