"""Evaluate daily parking demand in Ttukseom using Seoul OA-21084.

This is independent of the hourly vacancy endpoint. Never feed daily usage
totals into the live observation database.
"""
from __future__ import annotations

import argparse
import csv
import gzip
import io
import json
from datetime import date, timedelta
from math import cos, sin, tau
from pathlib import Path

import numpy as np
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "ttukseom-daily.csv.gz"
LOTS = tuple(f"뚝섬{i}주차장" for i in range(1, 5))
START, SPLIT, END = date(2024, 1, 1), date(2026, 10, 1), date(2027, 1, 1)
DAY = timedelta(days=1)
LAGS = (2, 3, 7, 14, 21, 28)


def extract(source: Path) -> bytes:
    """Select the four target lots and only the dated counts from the Seoul CSV."""
    raw = source.read_bytes()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp949")
    reader = csv.DictReader(io.StringIO(text))
    if not {"지구별", "주차장명", "날짜", "주차대수"} <= set(reader.fieldnames or []):
        raise ValueError("서울시 OA-21084 원본 파일이 필요합니다.")
    counts = {}
    for row in reader:
        name = row["주차장명"].strip()
        if name not in LOTS:
            continue
        d = date.fromisoformat(row["날짜"].strip().replace("/", "-"))
        if not START <= d < END:
            continue
        n = int(row["주차대수"].replace(",", ""))
        if row["지구별"].strip() != "PLT-005" or n < 0 or (d, name) in counts:
            raise ValueError(f"지구·대수·중복 확인 필요 {d} {name}")
        counts[d, name] = n
    if not all(any(k[1] == name for k in counts) for name in LOTS):
        raise ValueError("뚝섬 1~4주차장 자료가 필요합니다.")
    lines = ["day_kst,lot,daily_vehicles\n"]
    lines.extend(f"{d},{name},{count}\n" for (d, name), count in sorted(counts.items()))
    return "".join(lines).encode("utf-8")


def load(data: bytes) -> dict:
    series = {name: {} for name in LOTS}
    for row in csv.DictReader(io.StringIO(data.decode("utf-8"))):
        d, name, count = date.fromisoformat(row["day_kst"]), row["lot"], int(row["daily_vehicles"])
        if not START <= d < END or d in series[name] or count < 0:
            raise ValueError("잘못된 일별 기록입니다.")
        series[name][d] = count
    return series


def features(counts: dict, d: date) -> list:
    # At the start of D-1, only use days through D-2. No target-day usage fields.
    lagged = [counts[d - n * DAY] for n in LAGS]
    weekly = [counts[d - n * DAY] for n in range(2, 9)]
    weekday = [int(d.weekday() == i) for i in range(7)]
    phase = tau * (d.timetuple().tm_yday - 1) / 365.25
    calendar = [fn(k * phase) for k in (1, 2) for fn in (sin, cos)]
    return lagged + [sum(weekly) / 7] + weekday + calendar


def score(rows: list) -> dict:
    summary = {"test": len(rows)}
    observed = np.array([r["actual"] for r in rows])
    for key in ("last_week", "past_four_weeks", "ridge"):
        diff = np.array([r[key] for r in rows]) - observed
        summary[key] = {"mae": round(float(np.abs(diff).mean()), 2),
                        "rmse": round(float(np.sqrt(np.mean(diff ** 2))), 2)}
    return summary


def backtest(name: str, counts: dict) -> tuple:
    train, test = [], []
    for d in sorted(counts):
        try:
            x = features(counts, d)
        except KeyError:
            continue  # exact calendar lags only. Do not turn a missing day into zero.
        if d <= SPLIT - 2 * DAY:
            train.append((x, counts[d]))
        elif SPLIT <= d < END:
            test.append((x, d))
    if len(train) < 365 or len(test) < 60:
        raise ValueError(f"{name} 학습 또는 검증 일수 부족")
    model = make_pipeline(StandardScaler(), Ridge(alpha=1.0))
    model.fit([x for x, _ in train], [y for _, y in train])
    predicted = model.predict([x for x, _ in test])
    rows = []
    for (x, d), y in zip(test, predicted, strict=True):
        same_days = [counts[d - DAY*i] for i in (7, 14, 21, 28)]
        rows.append({"lot": name, "day": d.isoformat(), "actual": counts[d],
                     "last_week": same_days[0], "past_four_weeks": round(sum(same_days) / 4),
                     "ridge": max(0, round(float(y)))})
    return len(train), rows


def evaluate(data: bytes) -> tuple:
    series = load(data)
    report = {"source": "https://data.seoul.go.kr/dataList/OA-21084/S/1/datasetView.do",
              "target": "주차장별 하루 이용 대수", "unit": "대/일",
              "records": sum(map(len, series.values())), "start": START.isoformat(),
              "train_labels_through": (SPLIT - 2 * DAY).isoformat(),
              "test_from": SPLIT.isoformat(), "test_through": (END - DAY).isoformat(),
              "input_lag_days_min": 2, "lots": {}}
    all_rows = []
    for name, counts in series.items():
        n, rows = backtest(name, counts)
        report["lots"][name] = {"records": len(counts), "train": n, **score(rows)}
        all_rows.extend(rows)
    report["pooled"] = score(all_rows)
    return report, all_rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="뚝섬 일별 이용 대수 과거 검증")
    parser.add_argument("--csv", type=Path, help="서울시 일별 CSV를 제공하면 포함된 자료와 대조합니다.")
    parser.add_argument("--predictions", type=Path, help="날짜별 예측과 공개 대수를 CSV로 저장합니다.")
    args = parser.parse_args()
    data = gzip.decompress(DATA.read_bytes())
    if args.csv and data != extract(args.csv):
        raise ValueError("원본의 2024~2026년 집계와 저장된 기록이 다릅니다. 정정 내역을 확인하세요.")
    report, rows = evaluate(data)
    if args.predictions:
        with args.predictions.open("w", newline="", encoding="utf-8-sig") as f:
            writer = csv.DictWriter(f, fieldnames=rows[0].keys(), lineterminator="\n")
            writer.writeheader()
            writer.writerows(rows)
    print(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False))
