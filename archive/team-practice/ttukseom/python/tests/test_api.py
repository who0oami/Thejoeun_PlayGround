import math
import os
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from forecast import NotReady
from live_forecast import live_prediction, model_path, train_live
from parking_store import KST, LOT_NAMES, history, record
from router import app


def sample(at):
    return [
        {"parkinglotname": name, "capacity": c,
         "available": round(c * (0.55 + 0.25 * math.cos(at.timestamp() / 86400 * math.tau)))}
        for name, c in zip(LOT_NAMES, (64, 356, 123, 131))
    ]


class ParkingAPI(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        env = patch.dict(os.environ, FLOW_DB_PATH=str(Path(temp.name) / "test.sqlite3"))
        env.start()
        self.addCleanup(env.stop)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_history_is_not_a_fallback(self):
        response = self.client.get("/parkinglot/predict?hours=1")
        self.assertEqual(response.status_code, 503)
        self.assertIn("뚝섬", response.json()["detail"])
        result = self.client.get("/parkinglot/predict?hours=1&source=demo").json()["data"]
        self.assertEqual(result["source"], "demo")
        self.assertEqual(result["lots"][0]["predicted_available"], 930)
        self.assertEqual(result["lots"][0]["actual_available"], 944)
        self.assertEqual(history(), {})
        self.assertFalse(model_path().exists())

    def test_all_dates_and_hours_via_api(self):
        for d in range(1, 31):
            for h in range(1, 9):
                day = f"2026-06-{d:02d}"
                response = self.client.get("/parkinglot/predict", params={
                    "source": "demo", "hours": h, "day": day})
                self.assertEqual(response.status_code, 200)
                data = response.json()["data"]
                self.assertEqual(data["as_of"], f"{day}T10:00:00+09:00")
                self.assertEqual(data["hours"], h)
                self.assertEqual(data["lots"][0]["parkinglotname"], "잠실역")

    def test_invalid_requests(self):
        for query in ("hours=0", "hours=9", "hours=1.5", "hours=x", "", "hours=1&source=x",
                      "hours=1&source=demo&day=2026-05-31", "hours=1&day=2026-06-01"):
            with self.subTest(query=query):
                self.assertEqual(self.client.get("/parkinglot/predict?" + query).status_code, 422)

    @patch("live_forecast.crawl_live_parkinglots")
    def test_capture_errors_are_not_observations(self, crawl):
        crawl.side_effect = RuntimeError("수집 오류")
        self.assertEqual(self.client.get("/parkinglot/live").status_code, 503)
        self.assertEqual(history(), {})
        crawl.side_effect = None
        crawl.return_value = sample(datetime.now(KST))
        response = self.client.get("/parkinglot/live")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["source"], "live")
        self.assertEqual(len(history()), 1)
        with self.assertRaises(NotReady):
            train_live()
        self.assertFalse(model_path().exists())

    def test_live_pipeline_with_generated_observations(self):
        # Temporary database only. Generated data is never part of the app or metrics.
        end = datetime.now(KST).replace(second=0, microsecond=0)
        for i in range(21 * 24 * 4):
            at = end - timedelta(minutes=i * 15)
            record(sample(at), at)
        trained = train_live()
        self.assertEqual(len(trained["models"]), 4)
        for h in range(1, 9):
            result = self.client.get("/parkinglot/predict", params={"hours": h})
            self.assertEqual(result.status_code, 200, result.text)
            data = result.json()["data"]
            self.assertEqual(data["source"], "live")
            self.assertEqual(data["as_of"], end.isoformat())
            self.assertEqual(tuple(row["parkinglotname"] for row in data["lots"]), LOT_NAMES)
            for row in data["lots"]:
                self.assertTrue(0 <= row["predicted_available"] <= row["capacity"])
                self.assertNotIn("actual_available", row)
        with self.assertRaises(NotReady):
            live_prediction(1, end + timedelta(minutes=31))
        later = end + timedelta(hours=4)
        record(sample(later), later)
        with self.assertRaises(NotReady):
            live_prediction(1, later)
        model_path().write_text("broken", encoding="utf-8")
        with self.assertRaises(NotReady):
            live_prediction(1, later)
