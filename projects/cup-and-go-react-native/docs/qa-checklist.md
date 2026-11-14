# Cup & Go v1.2 — iOS/Android QA 체크리스트

> 상태: SQLite 서버 + SQL 테스트 완료 / 기기 실행·타입 검사·번들 QA 대기

## 개발 환경

- [ ] `npm install` 성공 / 새 `package-lock.json` 생성
- [ ] `npm run api`로 SQLite 주문 서버 시작
- [ ] `npm start`로 Expo 실행
- [ ] iOS Simulator에서 앱 열기 (Xcode 필요)
- [ ] Android Emulator에서 앱 열기 (Android Studio 필요)
- [ ] `npm run typecheck` / `npm run lint` / `npm test`

## 필수 장바구니/주문 흐름

- [ ] 서버 메뉴 조회: 전체 메뉴 / 검색 / 카테고리 필터
- [ ] 메뉴 상세에서 수량 2 담기 → 장바구니 2개 표시
- [ ] **앱을 완전히 종료했다가 다시 열기** → 장바구니 2개 유지 (기기 SQLite)
- [ ] 같은 메뉴 19개 추가 → 최대 20개로 제한
- [ ] 다른 메뉴 추가 → 총액 계산 및 개별 품목 표시
- [ ] 메뉴 수량 변경 → SQLite에도 수량 변경 유지
- [ ] 수량 0/삭제 버튼 → 항목 제거
- [ ] 전체 비우기 → 목록 초기화 및 재실행 후 빈 장바구니
- [ ] **서버 종료** → 이미 담은 장바구니 열기/수정/삭제 성공
- [ ] 서버 종료 상태에서 주문 버튼 → 오류 메시지, 장바구니 유지
- [ ] 서버 재시작 후 주문 → 성공 메시지, 기기 장바구니 비움
- [ ] 서버 DB 확인 → 주문 기록이 남고 서버를 재시작해도 유지
- [ ] 주문 응답 시간 초과/재시도 → 중복 주문 생성되지 않음

## 플랫폼 및 UX

- [ ] iOS 화면 이동/복귀와 안전 영역
- [ ] Android 화면 이동/복귀와 키보드
- [ ] 실기기에서 Mac LAN IP API 연결
- [ ] 긴 메뉴명/작은 화면에서 레이아웃 안정성
- [ ] 앱 삭제 후 재설치 시 로컬 장바구니 초기화 확인
- [ ] 웹에서는 AsyncStorage 폴백 사용 확인 (네이티브 SQLite와 별개)

## 자동 검증 결과 (2026-11-13)

- [x] Node 서버 SQLite: 메뉴 GET·503, 서버 장바구니 REST CRUD, 주문 등록·서버 재시작 지속성·가격 검증·중복 요청 방지 (3 테스트)
- [x] `cart_items` SQLite SQL: 중복 추가·최대 수량·수정·삭제·무효 수량 거절 (1 테스트)
- [x] TypeScript/TSX 구문 파싱 (22개 파일, 문법 오류 0개)
- [ ] Expo Native UI 실제 동작
- [ ] TypeScript 전체 타입 검사·ESLint·Expo 번들 (npm 레지스트리 연결 불가)

완료 항목만 이력서/블로그에 기재할 것. 실기기 확인 후 실행 OS/기종, 검증 날짜, 스크린샷과 실패/수정 내용을 기록하세요.

## 2026-11-14 추가 확인

- [x] Node.js 22.16 / SQLite 자동 테스트 4개 재실행 통과.
- [x] 별도의 GitHub Pages 웹 체험판 HTML (Git blob `63664e5575c8332bb508589a7c210726f12add36`)을 Chromium 144에 로컬 문서로 렌더링해 UI 시나리오 10개 통과, 페이지 JS 오류 0건. 저장소 제한으로 정상 저장·복원은 모의 localStorage 사용. 저장 불가 시 오류 표시 및 장바구니 보존 확인.
- [ ] 공개 사이트 및 Safari 실접속 검증.
- [ ] Expo Go 또는 iOS/Android 시뮬레이터·실기기에서 React Native 앱 실행 및 네이티브 SQLite 재실행 검증.

현재 프로젝트는 Expo SDK 58, expo-sqlite ~58.0.17을 사용한다. Expo Go의 SQLite 지원과 실제 앱 실행 성공은 별개다. Android에서는 SDK 58과 호환되는 Expo Go를 https://expo.dev/go 에서 확인한다. iPhone App Store의 Expo Go는 공식 문서상 SDK 54까지만 제공되므로 SDK 58은 호환 iOS 시뮬레이터 또는 별도 개발 빌드가 필요하다. 실기기 API 연결에는 개발 머신 LAN IP로 EXPO_PUBLIC_API_URL을 지정하고 서버를 함께 실행한다. 참고: https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/.
