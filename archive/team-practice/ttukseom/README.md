# Flow · 뚝섬한강공원 주차 현황과 잔여 대수 예측

출발할 때 보이는 빈자리가 도착할 때도 남아 있을까? 뚝섬한강공원 방문자가 주차장별 빈자리를 비교할 수 있는 iOS 앱을 만들고, 시간대별 입출차 기록으로 몇 시간 뒤의 잔여 대수를 예측하는 실험을 진행했습니다.

**2026년 4월 · 3인 팀 프로젝트**  
**유지현** | 팀장 · 대체 데이터 검토 및 iOS 앱과 API 연동 · 팀 발표 이후 개인 개발

[프로젝트 회고와 팀 발표 자료](https://who0oami.github.io/projects.html#flow) · [iOS](swift/hangangpark/) · [FastAPI](python/router.py) · [관리자 웹](flutter_web/) · [k6](loadtest/k6/)

<img src="https://who0oami.github.io/assets/case-study/flow-team-app.webp" width="460" alt="팀 발표 당시 뚝섬한강공원 주차 현황 앱 화면">

## 주차장별 빈자리를 보여주는 과정

| 구성 | 역할 |
| --- | --- |
| [SwiftUI 앱](swift/hangangpark/) | 주차장별 잔여 대수와 혼잡도를 비교하고 공지를 확인합니다. |
| [Flutter Web](flutter_web/lib/main.dart) | 관리자가 주차장을 검색하고 지도에서 위치를 확인하며 공지를 관리합니다. |
| [FastAPI](python/router.py) | 주차장 기본 정보와 현재 현황을 서로 다른 경로로 제공합니다. 사용자와 관리자 인증도 처리합니다. |

```mermaid
flowchart TD
    A[SwiftUI 앱] --> B[FastAPI]
    C[Flutter 관리자 웹] --> B
    B --> D[주차장 기본 정보 조회]
    D --> E[(MySQL)]
    B --> F[현재 주차 현황 조회]
    F --> G[외부 주차 정보 페이지]
    F -->|수집 실패 또는 유효한 행 없음| H[예제 데이터]
```

[주차장 API](python/parkinglot.py)의 `GET /parkinglot`은 DB에서 이름, 좌표, 수용 대수를 읽습니다. `GET /parkinglot/live`는 [크롤러](python/parkinglot_crawler.py)가 수집한 전체 면수와 잔여 면수로 이용 대수와 점유율을 계산해 반환합니다.

> **현황 조회 시 주의할 점**  
> 외부 요청이 실패하거나 유효한 행을 찾지 못하면 크롤러가 미리 정의한 예제 값을 반환할 수 있습니다. HTTP 200만으로는 최신 정보인지 알 수 없습니다. 응답에 데이터 출처와 수집 시각을 추가하면 앱에서 예제 값과 실제 수집 값을 구분할 수 있습니다.

## 하루 입차 합계로는 오후 세 시의 빈자리를 알 수 없었습니다

확보한 뚝섬 과거 자료에는 하루 동안 들어온 차량 수만 있었습니다. 같은 날 500대가 들어왔더라도 오후 세 시까지 몇 대가 나갔는지에 따라 남은 자리는 달라집니다. 시간대별 입출차 기록이 있는 다른 주차장 중 뚝섬과 이용 패턴이 비슷한 곳을 찾았습니다.

남산예장은 뚝섬과 일별 입차량 상관계수가 0.3~0.4였고, 도봉산역과 개화산역은 평일 출퇴근 수요가 두드러졌습니다. **잠실역**은 뚝섬과 마찬가지로 주말에 이용량이 늘었고 일별 입차량 상관계수가 0.8 이상이어서 실험에 사용했습니다.

![3~10월 뚝섬과 잠실역의 요일별 평균 입차량을 정규화해 비교한 그래프](https://who0oami.github.io/assets/case-study/flow-weekly-pattern.webp)

### 예측 실험과 검증 결과

수용량을 1,000대로 가정하고 누적 입차량에서 누적 출차량을 뺀 뒤, 그만큼을 수용량에서 차감해 시간대별 잔여 대수를 만들었습니다. 최근 1~2시간의 입차량과 직전 잔여 대수를 릿지 회귀 모델에 입력했습니다. 매월 1~22일 자료로 학습하고 23일부터 말일까지의 자료로 검증했습니다.

| 동절기 제외 | 평균 절대 오차(MAE) | 결정계수(R²) |
| --- | ---: | ---: |
| 평일 | 39.60대 | 0.8662 |
| 주말 | 39.46대 | 0.8624 |

[팀 발표 당시의 결과](https://who0oami.github.io/projects.html#flow)에서 모델은 모의 잔여 대수를 평균 약 40대 차이로 예측했습니다. 뚝섬 현장에서 시간대별로 측정한 잔여 대수와의 오차는 아직 확인하지 못했습니다. 현재 앱의 현황 조회 API와 이 예측 실험은 별개입니다.

## 로컬에서 API 확인하기

이 디렉터리에서 Python 가상환경을 활성화한 뒤 아래 명령을 실행합니다. 의존성은 서버의 import 기준입니다.

```bash
python -m pip install fastapi uvicorn pymysql requests lxml
python python/router.py
```

다른 터미널에서 서버 응답을 확인합니다.

```bash
curl http://127.0.0.1:8008/health
# {"message":"ok"}
```

- 기본 설정에서는 [Swagger UI](http://127.0.0.1:8008/docs)에서 요청 형식을 확인할 수 있습니다.
- DB 조회에는 MySQL과 해당 테이블이 필요합니다. [설정 파일](python/config.py)을 참고해 `python/.env`에 `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`을 지정합니다. 이메일 인증에는 SMTP 설정도 필요합니다.
- 서버 상태 확인은 DB 연결이나 외부 데이터 수집 성공 여부까지 검사하지 않습니다.

### k6 부하 테스트

[중간 부하](loadtest/k6/medium.js)의 통과 기준은 p95 응답 시간 500ms 미만과 실패율 1% 미만입니다. [높은 부하](loadtest/k6/high.js)는 각각 800ms 미만, 2% 미만입니다. [성능 가정](PERFORMANCE_ASSUMPTIONS.md)과 함께 설정한 목표이며 실측 결과는 포함하지 않았습니다.

두 스크립트는 요청의 20%를 `/facility`로 보내지만 [현재 시설 라우터](python/facility.py)는 `/facility/recommendations`를 제공합니다. 실행 전 경로와 필수 인자를 맞춰야 404 응답이 실패율에 섞이지 않습니다. 현황 조회는 외부 사이트에 요청을 보내므로 반복 테스트에는 로컬 모의 응답을 권장합니다.
