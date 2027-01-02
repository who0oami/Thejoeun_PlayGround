"""Read-only, chronological backtest of the Ttukseom models against saved observations."""
from __future__ import annotations

import argparse
import json
import math
import os
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path

from forecast import DAY, HORIZONS, HOUR, NotReady, Observation, features, fit, predict
from parking_store import BUCKET_SECONDS, KST, LOT_NAMES, RETENTION_SECONDS, validate_snapshot


def _iso(t: int) -> str:
    return datetime.fromtimestamp(t, KST).isoformat()


def read_observations(path: Path) -> dict:
    # parking_store.history() initializes missing databases. Evaluation must never do so.
    if not path.exists():
        return {}
    snapshots = {}
    query = """
        SELECT bucket, observed_at, lots FROM parking_snapshots
        WHERE bucket >= (SELECT MAX(bucket) FROM parking_snapshots) - ?
        ORDER BY bucket
    """
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        for bucket, observed_at, payload in db.execute(query, (RETENTION_SECONDS,)):
            at = datetime.fromisoformat(observed_at)
            if (at.utcoffset() is None or bucket % BUCKET_SECONDS
                    or not bucket <= at.timestamp() < bucket + BUCKET_SECONDS):
                raise ValueError("관측 시각이 저장 구간과 다릅니다.")
            snapshots[bucket] = validate_snapshot(json.loads(payload))
    return snapshots


def _errors(series, cutoff, hours, model):
    # Same rolling origins as forecast.fit. Both forecasts use the very same labels.
    errors = []
    cap = model["capacity"]
    for t in series:
        end = t + hours * HOUR
        if t < cutoff or end not in series or series[end].capacity != cap:
            continue
        try:
            value = predict(model, features(series, t, hours), series[t].capacity)
        except NotReady:
            continue
        actual = series[end].available
        errors.append((value - actual, series[t].available - actual))
    if len(errors) != model["metrics"]["test"]:
        raise RuntimeError("학습 코드와 평가 코드가 선택한 검증 표본 수가 다릅니다.")
    return errors


def _metrics(errors, train_count):
    n = len(errors)
    result = {"train": train_count, "test": n}
    for index, prefix in enumerate(("", "unchanged_")):
        result[prefix + "mae"] = round(sum(abs(e[index]) for e in errors) / n, 2)
        result[prefix + "rmse"] = round(math.sqrt(sum(e[index] ** 2 for e in errors) / n), 2)
    return result


def evaluate(path: Path) -> dict:
    snapshots = read_observations(path)
    report = {"status": "insufficient_data", "snapshots": len(snapshots)}
    if not snapshots:
        return dict(report, reason="저장된 뚝섬 관측 기록이 없습니다.")
    first, last = min(snapshots), max(snapshots)
    end = last + BUCKET_SECONDS
    cutoff = end - 7 * DAY
    report.update(first_bucket=_iso(first), last_bucket=_iso(last), split=_iso(cutoff))
    # Match train_live: all available training history, at least two weeks,
    # followed by a separate seven-day holdout. No interpolation across gaps.
    if first > cutoff - 14 * DAY:
        return dict(report, reason="학습 14일과 검증 7일을 합쳐 최소 21일의 기록이 필요합니다.")
    for label, start, stop in (("학습", cutoff - 14 * DAY, cutoff), ("검증", cutoff, end)):
        count = sum(start <= t < stop for t in snapshots)
        required = math.ceil(0.8 * (stop - start) / BUCKET_SECONDS)
        if count < required:
            return dict(report, reason=f"{label} 구간의 관측률이 80% 미만입니다. {count}건 수집, 최소 {required}건 필요.")

    series = {
        name: {t: Observation(rows[i]["available"], rows[i]["capacity"])
               for t, rows in snapshots.items()}
        for i, name in enumerate(LOT_NAMES)
    }
    scores = {}
    for h in HORIZONS:
        pooled, per_lot = [], {}
        for name, data in series.items():
            # Refit in memory. A deployed model could know about this holdout.
            try:
                model = fit(data, cutoff, h)
            except NotReady as exc:
                return dict(report, reason=f"{name} {h}시간 뒤 평가 불가. {exc}")
            pairs = _errors(data, cutoff, h, model)
            per_lot[name] = _metrics(pairs, model["metrics"]["train"])
            pooled.extend(pairs)
        scores[str(h)] = {
            "pooled": _metrics(pooled, sum(row["train"] for row in per_lot.values())),
            "lots": per_lot,
        }
    return dict(report, status="ok", horizons=scores)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="뚝섬 관측 기록의 마지막 7일로 릿지 회귀와 현재 값 유지를 비교합니다.")
    parser.add_argument("--db", type=Path, default=os.getenv("FLOW_DB_PATH") or Path(__file__).with_name("parking.sqlite3"))
    parser.add_argument("--json", action="store_true", help="주차장별 지표까지 JSON으로 출력")
    args = parser.parse_args(argv)
    try:
        report = evaluate(args.db)
    except (sqlite3.Error, OSError, ValueError, TypeError, AttributeError, OverflowError, RuntimeError) as exc:
        report = {"status": "invalid_data", "reason": f"관측 기록을 평가할 수 없습니다. {exc}"}
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False))
    elif report["status"] != "ok":
        if "snapshots" in report:
            print(f'뚝섬 관측 시점 {report["snapshots"]}건')
        print(report["reason"])
    else:
        print(f'뚝섬 검증 구간 {report["split"]} ~ {report["last_bucket"]} (15분 단위)')
        print("표본은 주차장별 예측 건수이며 오차 단위는 대입니다.")
        print("시간  학습  검증  MAE  RMSE  현재값유지_MAE  현재값유지_RMSE")
        for hours, row in report["horizons"].items():
            print(hours, "{train} {test} {mae:.2f} {rmse:.2f} {unchanged_mae:.2f} {unchanged_rmse:.2f}".format(**row["pooled"]))
    return {"ok": 0, "insufficient_data": 1, "invalid_data": 2}[report["status"]]


if __name__ == "__main__":
    raise SystemExit(main())
