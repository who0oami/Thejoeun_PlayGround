"""Validated, all-lot observations. Each 15-minute bucket holds its first sample."""
from __future__ import annotations

import json
import os
import sqlite3
from contextlib import closing, contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path

KST = timezone(timedelta(hours=9))
LOT_NAMES = tuple(f"뚝섬{i}주차장" for i in range(1, 5))
BUCKET_SECONDS = 15 * 60
RETENTION_SECONDS = 90 * 24 * 3600


def validate_snapshot(rows: list[dict]) -> list[dict]:
    """Never fill in missing lots or interpret unavailable counts as zero."""
    if len(rows) != len(LOT_NAMES):
        raise ValueError("뚝섬 주차장 네 곳의 정보가 모두 필요합니다.")
    for row in rows:
        free, total = row.get("available"), row.get("capacity")
        if (
            row.get("parkinglotname") not in LOT_NAMES
            or row.get("source", "live") != "live"
            or type(free) is not int
            or type(total) is not int
            or not 0 <= free <= total
            or total <= 0
        ):
            raise ValueError("주차장 명칭 또는 주차 대수를 확인할 수 없습니다.")
    ordered = sorted(rows, key=lambda row: row["parkinglotname"])
    if tuple(row["parkinglotname"] for row in ordered) != LOT_NAMES:
        raise ValueError("주차장 정보가 중복되었습니다.")
    return ordered


@contextmanager
def _database():
    path = os.getenv("FLOW_DB_PATH") or Path(__file__).with_name("parking.sqlite3")
    try:
        with closing(sqlite3.connect(path, timeout=5)) as db, db:
            db.execute("""
                CREATE TABLE IF NOT EXISTS parking_snapshots (
                    bucket INTEGER PRIMARY KEY,
                    observed_at TEXT NOT NULL,
                    lots TEXT NOT NULL
                )
            """)
            yield db
    except sqlite3.Error as exc:
        raise RuntimeError("주차 현황 기록에 접근할 수 없습니다.") from exc


def record(rows: list[dict], at: datetime) -> None:
    if at.utcoffset() is None:
        raise ValueError("수집 시각에는 시간대가 필요합니다.")
    payload = json.dumps(validate_snapshot(rows), allow_nan=False, ensure_ascii=False)
    bucket = int(at.timestamp()) // BUCKET_SECONDS * BUCKET_SECONDS
    observed = at.astimezone(KST).isoformat(timespec="seconds")
    with _database() as db:
        db.execute(
            "INSERT INTO parking_snapshots(bucket, observed_at, lots) VALUES (?, ?, ?) "
            "ON CONFLICT(bucket) DO NOTHING",
            (bucket, observed, payload),
        )
        db.execute(
            "DELETE FROM parking_snapshots WHERE bucket <= "
            "(SELECT MAX(bucket) FROM parking_snapshots) - ?",
            (RETENTION_SECONDS,),
        )


def history(window: int = RETENTION_SECONDS) -> dict[int, list[dict]]:
    """Fetch a time window ending with the newest observation, inclusive."""
    with _database() as db:
        snapshots = db.execute(
            "SELECT bucket, observed_at, lots FROM parking_snapshots "
            "WHERE bucket >= (SELECT MAX(bucket) FROM parking_snapshots) - ? ORDER BY bucket",
            (window,),
        ).fetchall()
    result = {}
    for bucket, observed, payload in snapshots:
        try:
            rows = validate_snapshot(json.loads(payload))
        except (ValueError, TypeError, AttributeError) as exc:
            raise RuntimeError("저장된 주차 현황을 확인할 수 없습니다.") from exc
        result[bucket] = [dict(row, observed_at=observed) for row in rows]
    return result
