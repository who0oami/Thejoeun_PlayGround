# V3 주문 관리
기존 SQLite order_json을 확장해 기존 주문과 가격 스냅샷, 중복 방지 키를 보존한다. 고객은 POST /orders 및 GET /orders, GET /orders/:id만 가능하며 PATCH/DELETE는 403. 관리자 키를 가진 요청은 GET /admin/orders, PATCH /admin/orders/:id, DELETE /admin/orders/:id 가능. DELETE는 논리 삭제(취소)로 기록과 사유를 보존한다. 접수 → 제조 → 준비 → 완료 순서이며 관리자는 완료 후에도 취소 가능. 취소 후 복구 불가. 실제 결제/환불 없음.
고객 앱과 관리자 웹은 5초 간격 폴링. 웹은 HTML/CSS/JS 기반 경량 로컬 콘솔.
실행: 기존 API 종료 후 CUP_ADMIN_TOKEN='직접정한12자이상키' npm run api. http://localhost:4000/admin 에서 키 입력. 키 커밋 금지. 정식 사용자 인증이 아닌 기기 ID 기반 데모이므로 공개 배포 금지. 운영 시 HTTPS, 정식 인증, 매장별 권한 필요.
QA: V2 iOS 실행 및 기능 정상은 사용자 보고. V3는 구현 후 미검증. npm run check, 주문 생성 및 조회, 관리자 변경, 완료 후 취소, 사용자 변경 403, 다른 기기 404, 인증 없이 401, 재시작 후 유지, Android 검증 필요.