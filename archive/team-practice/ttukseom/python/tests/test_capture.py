import os
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import Mock, patch

import requests

from parking_store import KST, LOT_NAMES, history, record
from parkinglot_crawler import crawl_live_parkinglots


def table(names=LOT_NAMES, available="9", capacity="100"):
    rows = "".join(
        f"<tr><td><span>{name}</span></td><td>서울</td><td>길찾기</td>"
        f"<td><span>{available}</span></td><td>{capacity}</td><td>1,720</td></tr>"
        for name in names
    )
    return (
        '<div id="regionTab01"><table><thead><tr><th>주차장명</th><th>주소</th>'
        '<th>길찾기</th><th>주차가능대수</th><th>주차구획수(계)</th><th>면적</th>'
        f'</tr></thead><tbody>{rows}</tbody></table></div>'
    )


class CrawlerTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, PARKINGLOT_SOURCE_URL="https://example.invalid/parking")
        env.start()
        self.addCleanup(env.stop)
        mocked = patch("parkinglot_crawler.requests.get")
        self.get = mocked.start()
        self.addCleanup(mocked.stop)

    def respond(self, page, status=200):
        self.get.return_value = Mock(status_code=status, content=page.encode())

    def test_valid_zero_and_thousands_separator(self):
        self.respond(table(LOT_NAMES[::-1], "0", "1,234"))
        rows = crawl_live_parkinglots()
        self.assertEqual(tuple(r["parkinglotname"] for r in rows), LOT_NAMES)
        self.assertEqual(rows[0]["available"], 0)
        self.assertEqual(rows[0]["occupied"], 1234)
        self.assertEqual(rows[0]["occupancy_rate"], 1)
        self.assertEqual(rows[0]["status_label"], "혼잡")
        self.assertTrue(self.get.call_args.kwargs["verify"])

    def test_missing_invalid_duplicate_and_reordered_data_raise(self):
        pages = [
            "", "<html>점검</html>", table(LOT_NAMES[:3]), table(LOT_NAMES[:1] * 4),
            table().replace("주차가능대수", "주차구획수"),
            table().replace("뚝섬2주차장", "다른주차장"),
            table(available="101"), table(available="-1"), table(available=""),
            table(capacity="1,2"), table(capacity="0"), table(capacity="점검"),
        ]
        for page in pages:
            with self.subTest(page=page):
                self.respond(page)
                with self.assertRaises(RuntimeError):
                    crawl_live_parkinglots()

    def test_request_error_does_not_return_samples(self):
        self.respond(table(), 503)
        with self.assertRaises(RuntimeError):
            crawl_live_parkinglots()
        self.get.side_effect = requests.Timeout()
        with self.assertRaises(RuntimeError):
            crawl_live_parkinglots()


class StoreTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "test.sqlite3"
        env = patch.dict(os.environ, FLOW_DB_PATH=str(path))
        env.start()
        self.addCleanup(env.stop)
        self.at = datetime(2026, 6, 30, 8, 2, 24, tzinfo=timezone.utc)
        self.rows = [dict(parkinglotname=n, available=1, capacity=5) for n in LOT_NAMES]

    def test_first_per_bucket_with_exact_kst_timestamp(self):
        self.assertEqual(history(), {})
        record(self.rows[::-1], self.at)
        self.rows[0]["available"] = 4
        record(self.rows, self.at + timedelta(minutes=12))
        record(self.rows, self.at + timedelta(minutes=13))
        samples = history()
        bucket = int(datetime(2026, 6, 30, 17, tzinfo=KST).timestamp())
        self.assertEqual(list(samples), [bucket, bucket + 900])
        self.assertEqual(samples[bucket][0]["observed_at"], "2026-06-30T17:02:24+09:00")
        self.assertEqual(samples[bucket][0]["available"], 1)
        self.assertEqual(samples[bucket + 900][0]["available"], 4)
        self.assertEqual([r["parkinglotname"] for r in samples[bucket]], list(LOT_NAMES))

    def test_partial_demo_or_invalid_observations_are_not_saved(self):
        for rows in (self.rows[1:], self.rows[:1] * 4,
                     [dict(r, source="demo") for r in self.rows],
                     [dict(r, available=True) for r in self.rows]):
            with self.assertRaises(ValueError):
                record(rows, self.at)
        with self.assertRaises(ValueError):
            record(self.rows, self.at.replace(tzinfo=None))
        self.assertEqual(history(), {})

    def test_prediction_window_includes_exact_two_hour_lag(self):
        for i in range(13):
            record(self.rows, self.at + timedelta(minutes=15 * i))
        recent = history(window=7200)
        self.assertEqual(len(history()), 13)
        self.assertEqual(len(recent), 9)
        self.assertEqual(max(recent) - min(recent), 7200)

    def test_retention_uses_latest_sample(self):
        record(self.rows, self.at)
        record(self.rows, self.at + timedelta(days=90))
        record(self.rows, self.at - timedelta(days=1))
        self.assertEqual(len(history()), 1)


if __name__ == "__main__":
    unittest.main()
