import unittest

from receivers.python.forecaster import DemandForecaster


class ForecastParityTests(unittest.TestCase):
    def setUp(self):
        self.forecaster = DemandForecaster()

    def test_daily_sales_scales_saved_history(self):
        item = {"stock": 4, "dailySales": 3, "history": [3] * 14, "leadDays": 3}
        before = self.forecaster.forecast(item)["dailyDemand"]
        item["dailySales"] = 9
        after = self.forecaster.forecast(item)["dailyDemand"]
        self.assertGreater(after, before)
        self.assertEqual(after, 9)

    def test_target_includes_lead_and_target_day_demand(self):
        result = self.forecaster.forecast({"stock": 0, "dailySales": 3, "history": [3], "leadDays": 4}, 7)
        self.assertEqual(result["leadDemand"], 12)
        self.assertEqual(result["targetQty"], 33 + result["safetyStock"])

    def test_missing_negative_and_invalid_inputs_are_safe(self):
        result = self.forecaster.forecast({"stock": -3, "dailySales": -2, "history": [-4, "bad"], "leadDays": -5}, -2)
        self.assertEqual(result["dailyDemand"], 0)
        self.assertEqual(result["leadDemand"], 0)
        self.assertEqual(result["targetQty"], 0)
        self.assertEqual(result["daysCover"], float("inf"))


if __name__ == "__main__":
    unittest.main()
