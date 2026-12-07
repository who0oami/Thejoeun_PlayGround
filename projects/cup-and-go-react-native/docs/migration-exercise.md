# SwiftUI → React Native 메뉴 상세 전환 실습

## 범위
신규 작성한 SwiftUI 비교용 화면(migration/swiftui/MenuDetailView.swift)의 수량·합계·담기 계약을 기존 RN 상세 화면(src/app/menu/[id].tsx)과 비교한다. 실제 운영 중인 네이티브 앱을 교체한 경험은 아니다. SwiftUI 컴파일 및 네이티브 호스트 연동은 미검증.

| 계약 | SwiftUI | React Native |
| --- | --- | --- |
| 화면 상태 | @State quantity | useState |
| 수량 1~20 | Stepper | QuantityStepper |
| 합계 | price * quantity | money(item.price * quantity) |
| 담기 | onAdd 콜백 | CartContext.add → 로컬 SQLite |
| 화면 진입 | NavigationStack에서 push | Expo Router /menu/[id] |
| 복귀 | 네이티브 navigation | router.back 또는 replace |

## 완료 기준
- [ ] Xcode 샘플 타깃에서 SwiftUI 화면 빌드
- [ ] RN 상세 화면 양 플랫폼 빌드 및 실행
- [ ] 수량 경계 1·20, 합계, 담기, 복귀 결과 비교
- [ ] 실패 시 장바구니 진입하지 않는지 확인
- [ ] 실제 네이티브 호스트 연동은 별도 단계: 기존 화면에서 RN 화면을 띄우고 결과 전달, 기존 코드 제거 전 회귀 확인

네이티브 진입 연결이 완료되기 전에는 포트폴리오에 '기능 대응 비교 실습'으로만 기재한다.
