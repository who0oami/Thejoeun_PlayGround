# 공용 컴포넌트 카탈로그

| 컴포넌트 | 계약 | 사용 화면 |
| --- | --- | --- |
| PrimaryButton | label, onPress, disabled, secondaryLabel | 상세·장바구니·공용 상태 |
| QuantityStepper | value, onChange, min, max, disabled | 상세·장바구니 |
| MenuCard | 메뉴 정보 및 선택 콜백 | 목록 |
| ScreenStatus | loading/error/empty, 제목, 메시지 및 복구 액션 | 목록·상세 |

스타일은 기존 palette를 사용한다. 공용 상태 화면은 로딩·실패·빈 데이터를 구분하고 오류 시 재시도, 검색 결과가 없을 때 검색 초기화, 잘못된 상세 ID에서 목록 복귀를 제공한다. 실제 시각 검증은 docs/v2-validation.md 참조.
