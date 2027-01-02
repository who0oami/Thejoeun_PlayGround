"""Temporal integrity and replay checks. Run against the bundled public counts."""
import unittest
from datetime import date, datetime

import jamsil
from forecast import HOUR, NotReady, Observation, features, fit, predict, train
from parking_store import KST


class RidgeTests(unittest.TestCase):
    def test_only_exact_past_lags_are_used(self):
        data = {0: Observation(10, 100), HOUR: Observation(15, 100),
                2 * HOUR: Observation(12, 100)}
        self.assertEqual(features(data, 2 * HOUR, 8)[:3], [0.12, -0.03, 0.05])
        data[HOUR - 900] = data.pop(HOUR)
        with self.assertRaises(NotReady):
            features(data, 2 * HOUR, 8)
        data[HOUR] = Observation(15, 101)
        with self.assertRaises(NotReady):
            features(data, 2 * HOUR, 8)

    def test_holdout_cannot_change_scaler_or_weights(self):
        series = {t * HOUR: Observation(t % 51, 100) for t in range(400)}
        cutoff = 300 * HOUR
        model = fit(series, cutoff, 8)
        self.assertEqual(model["metrics"]["train"], 300 - 2 - 8)
        self.assertEqual(model["metrics"]["test"], 100 - 8)
        for t in series:
            if t >= cutoff:
                series[t] = Observation(99, 100)
        # A capacity change on the final holdout row must not select training data.
        series[max(series)] = Observation(99, 120)
        changed = fit(series, cutoff, 8)
        self.assertEqual(model["coef"], changed["coef"])
        self.assertEqual(model["intercept"], changed["intercept"])
        self.assertNotEqual(model["metrics"]["mae"], changed["metrics"]["mae"])

    def test_prediction_bounds_and_mismatched_inputs(self):
        model = {"capacity": 64, "coef": [1.0], "intercept": 0.0}
        self.assertEqual(predict(model, [-0.1], 64), 0)
        self.assertEqual(predict(model, [1.2], 64), 64)
        with self.assertRaises(NotReady):
            predict(model, [0.8], 65)
        with self.assertRaises(NotReady):
            predict(model, [0.8, 0.2], 64)

    def test_swift_tie_rounding_and_constant_baseline(self):
        series = {t * HOUR: Observation(50, 100) for t in range(400)}
        metrics = fit(series, 300 * HOUR, 1)["metrics"]
        self.assertEqual(metrics["mae"], 0)
        self.assertEqual(metrics["unchanged_mae"], 0)
        self.assertEqual(metrics["old_rule_mae"], 3)  # Swift rounds 2.5 up


class JamsilTests(unittest.TestCase):
    def test_missing_march_count_invalidates_remainder_of_day(self):
        series = jamsil.observations()
        t = int(datetime(2026, 3, 23, 16, tzinfo=KST).timestamp())
        self.assertIn(t, series)
        for h in range(1, 9):
            self.assertNotIn(t + h * HOUR, series)
        self.assertEqual(series[t + 9 * HOUR], Observation(1000, 1000, 1))
        with self.assertRaises(NotReady):
            features(series, t + 9 * HOUR, 1)

    def test_hourly_counts_become_available_after_the_hour(self):
        # June 27, 09:00 row contains 18 arrivals, 10:00 row contains 36.
        t = int(datetime(2026, 6, 27, 10, tzinfo=KST).timestamp())
        series = jamsil.observations()
        self.assertEqual(series[t], Observation(971, 1000, 18))
        self.assertEqual(series[t + HOUR], Observation(944, 1000, 36))
        self.assertEqual(features(series, t, 1)[3:5], [0.018, 0.008])

    def test_retrain_reproduces_export_and_june_scores(self):
        series = jamsil.observations()
        retrained = train(series, int(jamsil.SPLIT.timestamp()))
        for h in range(1, 9):
            model = retrained[str(h)]
            saved = jamsil.models()[str(h)]
            self.assertEqual(model["metrics"]["test"], 30 * 24 - h)
            self.assertEqual(model["metrics"], saved["metrics"])
            self.assertAlmostEqual(model["intercept"], saved["intercept"], places=8)
            for new, old in zip(model["coef"], saved["coef"], strict=True):
                self.assertAlmostEqual(new, old, places=8)

    def test_all_240_replays_use_the_selected_day_and_horizon(self):
        series = jamsil.observations()
        for day in range(1, 31):
            at = datetime(2026, 6, day, 10, tzinfo=KST)
            t = int(at.timestamp())
            for h in range(1, 9):
                result = jamsil.replay(h, at.date())
                self.assertEqual(result["source"], "demo")
                self.assertEqual(result["as_of"], at.isoformat())
                self.assertEqual(result["hours"], h)
                lot, = result["lots"]
                self.assertEqual(lot["parkinglotname"], "잠실역")
                self.assertEqual(lot["available"], series[t].available)
                self.assertEqual(lot["actual_available"], series[t + h * HOUR].available)
                self.assertTrue(0 <= lot["predicted_available"] <= 1000)
        for day in (date(2026, 5, 31), date(2026, 7, 1)):
            with self.assertRaises(ValueError):
                jamsil.replay(1, day)
