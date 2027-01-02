"""Compare the replay model's implied net inflow to raw hourly Jamsil counts.

Run from python/ with: python evaluate_net_flow.py > ../docs/jamsil-net-flow.json
"""
from __future__ import annotations

import csv
import gzip
import json
import math
from datetime import datetime

from fastapi.testclient import TestClient

import jamsil
from forecast import HORIZONS, HOUR, features, predict
from parking_store import KST
from router import app

FIRST = int(jamsil.SPLIT.timestamp())
STOP = int(jamsil.END.timestamp())


def hourly_counts() -> dict[int, tuple[int, int]]:
    """An hour beginning at t is the label for [t, t+1h), never an input at t."""
    counts = {}
    with gzip.open(jamsil.CSV, "rt", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            t = int(datetime.fromisoformat(row["hour_kst"]).replace(tzinfo=KST).timestamp())
            if FIRST <= t < STOP:
                pair = int(row["entries"]), int(row["exits"])
                if t % HOUR or t in counts or min(pair) < 0:
                    raise ValueError("잠실역 검증 구간에 중복되거나 잘못된 집계가 있습니다.")
                counts[t] = pair
    if len(counts) != (STOP - FIRST) // HOUR:
        raise ValueError("검증 구간의 시간별 입출차 집계가 누락되었습니다.")
    return counts


def observed_net(counts, at, hours):
    # No midnight reset or clipping of the target, including overnight windows.
    return sum(counts[t][0] - counts[t][1] for t in range(at, at + hours * HOUR, HOUR))


def api_net(client, at, hours):
    response = client.get("/parkinglot/predict", params={
        "source": "demo", "hours": hours, "day": at.date().isoformat(),
    })
    response.raise_for_status()
    data = response.json()["data"]
    lot, = data["lots"]
    if (data["as_of"] != at.isoformat() or data["hours"] != hours
            or data["source"] != "demo" or lot["parkinglotname"] != "잠실역"):
        raise ValueError("시연 응답의 대상이나 시각이 평가 조건과 다릅니다.")
    return lot["available"] - lot["predicted_available"]


def metrics(pairs):
    n = len(pairs)
    result = {"test": n}
    # Each pair contains the model error and the zero-net-inflow baseline error.
    for errors, prefix in zip(zip(*pairs), ("", "unchanged_"), strict=True):
        result[prefix + "mae"] = round(sum(map(abs, errors)) / n, 2)
        result[prefix + "rmse"] = round(math.sqrt(sum(e * e for e in errors) / n), 2)
    return result


def summary(groups):
    return {
        "pooled": metrics([p for group in groups.values() for p in group]),
        "horizons": {str(h): metrics(group) for h, group in groups.items()},
    }


def evaluate() -> dict:
    counts = hourly_counts()
    series, models = jamsil.observations(), jamsil.models()
    hourly = {h: [] for h in HORIZONS}
    demo = {h: [] for h in HORIZONS}
    with TestClient(app) as client:
        for t in range(FIRST, STOP, HOUR):
            at = datetime.fromtimestamp(t, KST)
            # Only completed intervals are visible. Observation t ends with row t-1h.
            past = {k: series[k] for k in (t, t - HOUR, t - 2 * HOUR)}
            for h in HORIZONS:
                if t + h * HOUR > STOP:
                    break
                remaining = predict(models[str(h)], features(past, t, h), jamsil.CAPACITY)
                net = past[t].available - remaining
                actual = observed_net(counts, t, h)
                hourly[h].append((net - actual, -actual))
                if at.hour == 10:
                    served = api_net(client, at, h)
                    if served != net:
                        raise ValueError("시연 API와 저장 모델의 예측이 다릅니다.")
                    demo[h].append((served - actual, -actual))
    return {
        "source": "https://www.data.go.kr/data/15090908/fileData.do",
        "lot": "잠실역",
        "model": "python/data/jamsil.json",
        "train_from": jamsil.START.isoformat(),
        "train_target_before": jamsil.SPLIT.isoformat(),
        "validation_start": jamsil.SPLIT.isoformat(),
        "validation_end_exclusive": jamsil.END.isoformat(),
        "raw_hours": len(counts),
        "entries": sum(a for a, _ in counts.values()),
        "exits": sum(b for _, b in counts.values()),
        "unit": "대",
        "method": [
            "각 시점의 모의 잔여 대수에서 예측 잔여 대수를 빼서 모델의 예상 순유입량을 구했습니다.",
            "정답은 예측 시점부터 h시간 동안 서울시설공단이 집계한 입차 대수 합계에서 출차 대수 합계를 뺀 값입니다.",
            "6월 30일 23시 집계까지 포함합니다. 7월 1일 0시에 끝나는 구간도 6월 기록만 사용합니다.",
            "unchanged는 차량 수가 그대로 유지된다고 가정한 순유입 0대 기준선입니다.",
            "매일 10시 시연 API 호출 240건은 전체 시간대 평가의 일부입니다. 구간이 겹치는 예측은 독립 표본이 아닙니다.",
            "모델 입력은 자정마다 0대에서 시작하는 가상 1,000면 주차장 기준입니다. 원본 입출차 합계는 자정에 초기화하거나 보정하지 않았습니다.",
            "잠실역 순유입량을 비교한 보조 지표입니다. 뚝섬의 예측 정확도나 잠실역의 실제 빈자리 수 오차로 해석할 수 없습니다.",
        ],
        "hourly": summary(hourly),
        "api_10_kst": summary(demo),
    }


if __name__ == "__main__":
    print(json.dumps(evaluate(), ensure_ascii=False, indent=2, allow_nan=False))
