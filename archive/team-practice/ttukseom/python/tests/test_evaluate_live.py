"""Generated fixtures in temporary databases only. Never reported as live results."""
import io
import json
import math
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing, redirect_stdout
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from evaluate_live import evaluate, main
from parking_store import BUCKET_SECONDS, KST, LOT_NAMES, record

START = int(datetime(2026, 1, 1, tzinfo=KST).timestamp())
SPLIT = 14 * 96
END = 21 * 96


def rows(free):
    return [{"parkinglotname": name, "capacity": 64, "available": free} for name in LOT_NAMES]


class EvaluationTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "테스트 1.sqlite3"
        env = patch.dict(os.environ, FLOW_DB_PATH=str(self.path))
        env.start()
        self.addCleanup(env.stop)

    def populate(self, indices):
        record(rows(20), datetime.fromtimestamp(START, KST))
        samples = []
        for i in indices:
            t = START + i * BUCKET_SECONDS
            # Train only on 20. Withheld counts are 30, except for a final 40.
            free = 20 if i < SPLIT else 30 if i < END - 1 else 40
            samples.append((t, datetime.fromtimestamp(t, KST).isoformat(), json.dumps(rows(free))))
        with closing(sqlite3.connect(self.path)) as db, db:
            db.executemany("INSERT INTO parking_snapshots VALUES (?, ?, ?)", samples)

    def test_missing_db_never_created_and_no_metrics(self):
        output = io.StringIO()
        with redirect_stdout(output):
            self.assertEqual(main(["--json"]), 1)
        report = json.loads(output.getvalue())
        self.assertEqual(report["snapshots"], 0)
        self.assertNotIn("horizons", report)
        self.assertFalse(self.path.exists())

    def test_short_history(self):
        self.populate(range(1, 97))
        self.assertIn("21일", evaluate(self.path)["reason"])

    def test_sparse_validation_week_is_not_filled_in(self):
        self.populate([*range(1, SPLIT), END - 1])
        report = evaluate(self.path)
        self.assertIn("검증", report["reason"])
        self.assertIn("80%", report["reason"])
        self.assertNotIn("horizons", report)

    def test_rejects_demo_or_wrong_timestamp(self):
        for change in ({"source": "demo"}, {}):
            sample = rows(30)
            sample[0].update(change)
            self.path.unlink(missing_ok=True)
            self.populate([])
            with closing(sqlite3.connect(self.path)) as db, db:
                db.execute("UPDATE parking_snapshots SET lots=?, bucket=?",
                           (json.dumps(sample), START if change else START + BUCKET_SECONDS))
            with redirect_stdout(io.StringIO()) as output:
                self.assertEqual(main(["--db", str(self.path), "--json"]), 2)
            self.assertEqual(json.loads(output.getvalue())["status"], "invalid_data")

    def test_strict_split_matched_metrics_and_read_only(self):
        self.populate(range(1, END))
        before = self.path.read_bytes()
        report = evaluate(self.path)
        self.assertEqual(self.path.read_bytes(), before)
        self.assertEqual(report["split"], "2026-01-15T00:00:00+09:00")
        for h in range(1, 9):
            scores = report["horizons"][str(h)]
            n = 7 * 96 - 4 * h
            self.assertEqual(scores["pooled"]["train"], 4 * (SPLIT - 8 - 4 * h))
            self.assertEqual(scores["pooled"]["test"], 4 * n)
            self.assertEqual(set(scores["lots"]), set(LOT_NAMES))
            for row in scores["lots"].values():
                self.assertEqual(row["test"], n)
                # Constant training labels force the prediction 20 at every origin.
                self.assertEqual(row["mae"], round(10 + 10 / n, 2))
                self.assertEqual(row["rmse"], round(math.sqrt(100 + 300 / n), 2))
                self.assertEqual(row["unchanged_mae"], round(10 / n, 2))
                self.assertEqual(row["unchanged_rmse"], round(10 / math.sqrt(n), 2))
