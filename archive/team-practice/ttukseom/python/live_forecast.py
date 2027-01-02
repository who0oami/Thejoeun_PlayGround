"""Collect validated 15-minute observations and build Ttukseom-only models."""
from __future__ import annotations

import argparse
import json
import logging
import os
import tempfile
import time
from datetime import datetime
from pathlib import Path

from forecast import DAY, HOUR, NotReady, Observation, features, predict, train
from parking_store import BUCKET_SECONDS, KST, LOT_NAMES, history, record
from parkinglot_crawler import crawl_live_parkinglots

WAIT = "뚝섬 관측 기록을 모으고 있습니다. 잠실역 기록 시연에서 예측을 먼저 확인해 보세요."


def model_path() -> Path:
    db = os.getenv("FLOW_DB_PATH") or Path(__file__).with_name("parking.sqlite3")
    return Path(str(db) + ".ridge.json")


def collect() -> list[dict]:
    rows = crawl_live_parkinglots()
    record(rows, datetime.now(KST))
    return rows


def lot_series(snapshots: dict, index: int) -> dict[int, Observation]:
    return {t: Observation(rows[index]["available"], rows[index]["capacity"])
            for t, rows in snapshots.items()}


def train_live() -> dict:
    snapshots = history()
    if not snapshots:
        raise NotReady(WAIT)
    last = max(snapshots)
    split = last + BUCKET_SECONDS - 7 * DAY
    # At least two weeks for training and a separate week for validation.
    if min(snapshots) > split - 14 * DAY:
        raise NotReady(WAIT)
    for start, end in ((split - 14 * DAY, split), (split, last + BUCKET_SECONDS)):
        if sum(start <= t < end for t in snapshots) < 0.8 * (end - start) / BUCKET_SECONDS:
            raise NotReady("최근 3주에 수집이 빠진 구간이 많아 예측을 준비하고 있습니다.")
    models = {}
    for i, name in enumerate(LOT_NAMES):
        series = lot_series(snapshots, i)
        models[name] = train(series, split)
    bundle = {"as_of": last, "split": split, "models": models}
    path = model_path()
    # Readers never see half a model if the collector and API run together.
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False, mode="w", encoding="utf-8") as f:
        temp = Path(f.name)
        try:
            json.dump(bundle, f, ensure_ascii=False, allow_nan=False)
        except Exception:
            temp.unlink(missing_ok=True)
            raise
    try:
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)
    return bundle


def live_prediction(hours: int, now: datetime) -> dict:
    path = model_path()
    if not path.is_file():
        raise NotReady(WAIT)
    snapshots = history()
    if not snapshots:
        raise NotReady(WAIT)
    last = max(snapshots)
    current = snapshots[last]
    observed = datetime.fromisoformat(current[0]["observed_at"])
    if not 0 <= (now - observed).total_seconds() <= 2 * BUCKET_SECONDS:
        raise NotReady("최근 30분 이내에 수집한 뚝섬 주차 정보가 없습니다.")
    try:
        bundle = json.loads(path.read_text(encoding="utf-8"))
        if not 0 <= last - bundle["as_of"] <= 7 * DAY:
            raise NotReady("최근 관측 기록으로 모델을 다시 학습해야 합니다.")
        lots = []
        for i, name in enumerate(LOT_NAMES):
            row = current[i]
            data = lot_series({t: snapshots[t] for t in (last, last - HOUR, last - 2 * HOUR)
                               if t in snapshots}, i)
            x = features(data, last, hours)
            weights = bundle["models"][name][str(hours)]
            lots.append({"parkinglotname": name, "capacity": row["capacity"],
                         "available": row["available"],
                         "predicted_available": predict(weights, x, row["capacity"])})
    except (OSError, KeyError, ValueError, TypeError, OverflowError) as exc:
        raise NotReady("뚝섬 예측 모델을 읽을 수 없습니다. 재학습이 필요합니다.") from exc
    return {"hours": hours, "as_of": observed.isoformat(), "source": "live", "lots": lots}


def watch() -> None:
    last_attempt = None
    while True:
        try:
            collect()
            today = datetime.now(KST).date()
            if last_attempt != today:
                last_attempt = today
                train_live()
                logging.info("뚝섬 모델을 갱신했습니다.")
        except NotReady as exc:
            logging.info("%s", exc)
        except (OSError, RuntimeError, ValueError):
            logging.exception("수집 또는 학습 실패. 다음 15분 구간에 다시 수집합니다.")
        time.sleep(BUCKET_SECONDS - time.time() % BUCKET_SECONDS + 1)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("collect", "watch", "train"))
    action = parser.parse_args().action
    if action == "watch":
        watch()
    elif action == "collect":
        print([(r["parkinglotname"], r["available"]) for r in collect()])
    else:
        try:
            for name, models in train_live()["models"].items():
                for h, model in models.items():
                    print(name, h, model["metrics"])
        except NotReady as exc:
            parser.exit(1, str(exc) + "\n")
