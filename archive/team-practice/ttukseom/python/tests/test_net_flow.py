"""Jamsil net inflow uses raw counts, independent of the replay's simulated labels."""
import json
import unittest
from datetime import datetime
from io import StringIO
from pathlib import Path
from unittest.mock import patch

import evaluate_net_flow as evaluation
from forecast import HOUR, features
from parking_store import KST


class NetFlowTests(unittest.TestCase):
    def test_first_hour_and_end_exclusive(self):
        counts = evaluation.hourly_counts()
        at = int(datetime(2026, 6, 27, 10, tzinfo=KST).timestamp())
        self.assertEqual(evaluation.observed_net(counts, at, 1), 36 - 9)
        self.assertEqual(evaluation.observed_net(counts, at, 2), 36 - 9 + 139 - 15)
        self.assertEqual(evaluation.observed_net(counts, evaluation.STOP - HOUR, 1), 4 - 33)

    def test_unclipped_overnight_change_and_missing_hour(self):
        t = int(datetime(2026, 6, 3, 23, tzinfo=KST).timestamp())
        counts = {t: (1, 90), t + HOUR: (2, 8)}
        self.assertEqual(evaluation.observed_net(counts, t, 2), -95)
        with self.assertRaises(KeyError):
            evaluation.observed_net(counts, t, 3)

    def test_incomplete_or_duplicate_holdout_rejected(self):
        for n in (1, 2):
            csv = "hour_kst,entries,exits\n" + "2026-06-01 00:00,4,19\n" * n
            with patch("evaluate_net_flow.gzip.open", return_value=StringIO(csv)):
                with self.assertRaises(ValueError):
                    evaluation.hourly_counts()

    def test_metrics_compare_same_signed_targets(self):
        self.assertEqual(evaluation.metrics([(3, -6), (-4, 8)]), {
            "test": 2, "mae": 3.5, "rmse": 3.54,
            "unchanged_mae": 7.0, "unchanged_rmse": 7.07,
        })

    def test_replay_and_hourly_report(self):
        def causal_features(known, t, h):
            self.assertEqual(set(known), {t, t - HOUR, t - 2 * HOUR})
            self.assertGreaterEqual(t, evaluation.FIRST)
            self.assertLessEqual(t + h * HOUR, evaluation.STOP)
            return features(known, t, h)

        with patch.object(evaluation, "features", causal_features):
            report = evaluation.evaluate()
        hourly, demo = report["hourly"], report["api_10_kst"]
        self.assertEqual((report["raw_hours"], report["entries"], report["exits"]),
                         (720, 21434, 21659))
        self.assertEqual(hourly["pooled"]["test"], 5732)
        self.assertEqual(demo["pooled"]["test"], 240)
        for h in range(1, 9):
            self.assertEqual(hourly["horizons"][str(h)]["test"], 721 - h)
            self.assertEqual(demo["horizons"][str(h)]["test"], 30)
        saved = Path(__file__).resolve().parents[2] / "docs" / "jamsil-net-flow.json"
        self.assertEqual(report, json.loads(saved.read_text(encoding="utf-8")))
