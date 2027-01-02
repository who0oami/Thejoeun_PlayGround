"""Verify the public aggregate labels, dates and offline evaluation results."""
import csv
import gzip
import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

import ttukseom_daily as daily


class DailyTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.raw = gzip.decompress(daily.DATA.read_bytes())
        cls.series = daily.load(cls.raw)

    def test_seoul_csv_encodings_and_duplicates(self):
        lines = ["지구별,주차장명,주차대수,이용시간,날짜"] + [
            f"PLT-005,{name},985,93914,2026/12/10" for name in daily.LOTS]
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "seoul.csv"
            for encoding in ("cp949", "utf-8-sig"):
                path.write_text("\n".join(lines), encoding=encoding)
                series = daily.load(daily.extract(path))
                self.assertEqual(series[daily.LOTS[0]], {date(2026, 12, 10): 985})
            path.write_text("\n".join(lines + [lines[1]]))
            with self.assertRaises(ValueError):
                daily.extract(path)

    def test_missing_days_are_not_zeros(self):
        for series in self.series.values():
            self.assertEqual(len(series), 1093)
            for missing in (date(2024, 6, 2), date(2026, 8, 16), date(2026, 8, 17)):
                self.assertNotIn(missing, series)
                with self.assertRaises(KeyError):
                    daily.features(series, missing + 7 * daily.DAY)

    def test_unavailable_daily_totals_cannot_affect_forecast(self):
        name = daily.LOTS[0]
        values = self.series[name]
        _, original = daily.backtest(name, values)
        later = {d: n if d < daily.SPLIT - daily.DAY else n + 300 for d, n in values.items()}
        _, changed = daily.backtest(name, later)
        self.assertEqual(original[0]["ridge"], changed[0]["ridge"])
        self.assertNotEqual(original[0]["actual"], changed[0]["actual"])
        for d in (daily.SPLIT, date(2026, 12, 31)):
            available = {t: n for t, n in values.items() if t <= d - 2 * daily.DAY}
            self.assertEqual(daily.features(values, d), daily.features(available, d))

    def test_saved_scores_and_each_forecast(self):
        report, rows = daily.evaluate(self.raw)
        saved = daily.ROOT.parent / "docs" / "ttukseom-daily.json"
        self.assertEqual(report, json.loads(saved.read_text(encoding="utf-8")))
        self.assertEqual(len(rows), 92 * 4)
        with (daily.ROOT / "ttukseom-q4.csv").open(encoding="utf-8-sig") as f:
            for raw, result in zip(csv.DictReader(f), rows, strict=True):
                self.assertEqual(raw, {k: str(v) for k, v in result.items()})
                d = date.fromisoformat(raw["day"])
                series = self.series[raw["lot"]]
                self.assertEqual(result["actual"], series[d])
                self.assertEqual(result["last_week"], series[d - 7 * daily.DAY])
