# Cup & Go v1.2 — 시작하기

**저장 방식:** iOS·Android 앱에서 `expo-sqlite`로 기기에 장바구니를 저장합니다. 주문은 Node.js 개발 서버의 SQLite DB에 따로 기록합니다. Expo Web은 AsyncStorage 대체 구현입니다.

## 실행

```bash
npm install
npm run api
```

다른 터미널:

```bash
npm start
```

`i` (iOS 시뮬레이터), `a` (Android 에뮬레이터), `w` (웹). iOS는 macOS/Xcode, Android는 Android Studio 또는 실제 기기가 필요합니다. **실기기에서는 `.env`에 Mac IP를 반드시 설정**하세요.

## 확인할 순서

1. 서버 연결 후 메뉴 한 개 담기
2. 앱 완전 종료 → 재실행 → 장바구니 수량이 유지되는지 확인
3. 서버 종료 → 기존 장바구니 수정/삭제가 되는지 확인 (오프라인 SQLite)
4. 서버가 꺼진 상태에서 주문 → 오류 안내, 장바구니 유지 확인
5. 서버 재시작 → 주문 등록 → SQLite 서버 저장 확인
6. `npm run test:sqlite`로 서버/SQL 자동 테스트 확인

`/cart` HTTP REST CRUD 엔드포인트는 별도 학습용입니다. 실제 앱 장바구니 데이터는 동기화하지 않습니다.

## 면접에서 설명할 기술

- **React Native와 TypeScript:** 메뉴 목록 → 상세 → 장바구니 화면 간 상태 공유
- **SQLite:** 앱 종료 후에도 데이터가 유지되도록 CRUD·기기 저장 설계
- **HTTP API:** 메뉴 GET, 서버 주문 POST, 오류 시 데이터 보존
- **서버 검증:** 앱에서 전달한 가격은 신뢰하지 않고 서버 가격으로 합계 계산
- **Idempotency:** 주문 재시도 시 같은 요청 ID로 중복 저장 방지

**기기 QA는 아직 미완료:** 현재 개발 환경에서 npm 패키지 다운로드와 iOS/Android 시뮬레이터 실행이 불가능했습니다. 실제 실행 확인 이후에만 이력서에 iOS/Android 빌드 경험으로 기재하세요.
