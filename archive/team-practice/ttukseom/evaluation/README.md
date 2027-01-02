# 뚝섬 1~4주차장 일별 이용 대수

서울특별시 [한강공원 주차장 일별 이용 현황 OA-21084](https://data.seoul.go.kr/dataList/OA-21084/S/1/datasetView.do) · [공공데이터포털 15088968](https://www.data.go.kr/data/15088968/fileData.do) · 2027년 1월 2일 내려받음. 서울특별시 제공, 공공누리 제1유형 출처표시.

- [검증 방법과 결과](../docs/validation.md) · [날짜별 예측과 관측 대수](ttukseom-q4.csv) · [집계 JSON](../docs/ttukseom-daily.json)
- `ttukseom-daily.csv.gz`는 공식 CSV 67,115행 중 뚝섬(PLT-005) 네 곳의 2024~2026년 기록 4,372행만 추출한 자료입니다. 날짜·주차장명·주차대수를 남기고 열 이름, 날짜 형식과 정렬 순서를 변경했습니다. 원본에 없는 날짜를 채우지 않았습니다.
- `ttukseom-q4.csv`에서 actual은 원본 주차대수, last_week는 전주 같은 요일, past_four_weeks는 최근 4주 같은 요일 평균, ridge는 일별 릿지 회귀의 예측입니다. 단위는 모두 하루 이용 대수입니다. 한 시각의 주차 가능 대수와 구분합니다.

Flow 디렉터리에서 Python 3.12와 `python/requirements.txt`를 설치한 뒤 실행합니다. 첫 두 명령은 저장된 데이터만 사용합니다. 마지막 명령은 서울시 원본 파일을 직접 내려받은 경우 2024~2026년 집계가 저장본과 같은지도 확인합니다.

```bash
python evaluation/ttukseom_daily.py
python -m unittest discover -s evaluation -v
python evaluation/ttukseom_daily.py --csv /path/to/OA-21084.csv --predictions /tmp/ttukseom-check.csv
```
