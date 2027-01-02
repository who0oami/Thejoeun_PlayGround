"""Reproducible Jamsil replay using Seoul Facilities Corporation dataset 15090908."""
from __future__ import annotations

import csv
import gzip
import json
from datetime import date, datetime, time
from functools import lru_cache
from pathlib import Path

from forecast import HOUR, Observation, Series, features, predict, train
from parking_store import KST

DATA = Path(__file__).parent / "data"
CSV = DATA / "jamsil.csv.gz"
MODEL = DATA / "jamsil.json"
CAPACITY = 1000  # April team experiment's hypothetical lot size
START = datetime(2025, 6, 1, tzinfo=KST)
SPLIT = datetime(2026, 6, 1, tzinfo=KST)
END = datetime(2026, 7, 1, tzinfo=KST)
DEFAULT_DAY = date(2026, 6, 27)


def extract(source: Path) -> None:
    """Keep the original hourly counts, including the March gap. No interpolation."""
    counts = {}
    with source.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            if row["주차장명"].strip() != "잠실역":
                continue
            t = datetime.fromisoformat(row["시간대"]).replace(tzinfo=KST)
            if not START <= t < END:
                continue
            pair = int(row["입차대수"]), int(row["출차대수"])
            if t in counts or min(pair) < 0 or t.minute or t.second:
                raise ValueError(f"중복 또는 잘못된 기록 {t}")
            counts[t] = pair
    if len(counts) != 9479:
        raise ValueError("2026-06-30 기준 서울시설공단 원본 CSV를 사용하세요.")
    lines = ["hour_kst,entries,exits\n"]
    lines.extend(f"{t:%Y-%m-%d %H:%M},{a},{b}\n" for t, (a, b) in sorted(counts.items()))
    CSV.write_bytes(gzip.compress("".join(lines).encode(), mtime=0))


@lru_cache(maxsize=1)
def observations() -> Series:
    series = {}
    # The 10:00 row aggregates 10:00–10:59. It first becomes usable at 11:00.
    # Reset before each day, as the source provides no starting occupancy.
    expected, occupied = None, 0
    with gzip.open(CSV, "rt", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            t = datetime.fromisoformat(row["hour_kst"]).replace(tzinfo=KST)
            stamp = int(t.timestamp())
            if t.hour == 0:
                expected, occupied = stamp, 0
            if stamp != expected:
                continue  # unknown occupancy for the rest of an incomplete day
            entries, exits = int(row["entries"]), int(row["exits"])
            occupied = min(CAPACITY, max(0, occupied + entries - exits))
            expected = stamp + HOUR
            if expected < int(END.timestamp()):
                series[expected] = Observation(CAPACITY - occupied, CAPACITY, entries)
    return series


@lru_cache(maxsize=1)
def models() -> dict:
    return json.loads(MODEL.read_text(encoding="utf-8"))


def replay(hours: int, day: date) -> dict:
    if not SPLIT.date() <= day < END.date():
        raise ValueError("시연은 2026년 6월 1일부터 30일까지 선택할 수 있습니다.")
    at = datetime.combine(day, time(10), tzinfo=KST)
    t = int(at.timestamp())
    series = observations()
    model = models()[str(hours)]
    result = predict(model, features(series, t, hours), CAPACITY)
    return {
        "source": "demo", "hours": hours, "as_of": at.isoformat(),
        "lots": [{"parkinglotname": "잠실역", "capacity": CAPACITY,
                  "available": series[t].available, "predicted_available": result,
                  "actual_available": series[t + hours * HOUR].available}],
    }


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", type=Path, help="공공데이터포털 15090908 원본 CSV")
    args = parser.parse_args()
    if args.csv:
        extract(args.csv)
    weights = train(observations(), int(SPLIT.timestamp()))
    MODEL.write_text(json.dumps(weights, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    for h, model in weights.items():
        print(f"{h}h", model["metrics"])
