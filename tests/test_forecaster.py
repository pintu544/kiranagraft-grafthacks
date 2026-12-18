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

    def test_expiry_cap_reduces_target_quantity(self):
        result = self.forecaster.forecast({"stock": 4, "dailySales": 3, "history": [3], "leadDays": 3, "expiryDays": 2})
        self.assertEqual(result["targetQty"], 2)
        self.assertTrue(result["expiryCapApplied"])

    def test_expiry_risk_waste_math_and_non_perishable(self):
        milk = {"stock": 26, "dailySales": 9, "history": [9], "expiryDays": 2, "price": 29}
        self.assertEqual(self.forecaster.expiryRisk(milk), {"expiryDays": 2, "projectedWaste": 8, "wasteValue": 232, "level": "high"})
        self.assertEqual(self.forecaster.expiryRisk({**milk, "expiryDays": 0}), {"expiryDays": 0, "projectedWaste": 0, "wasteValue": 0, "level": "none"})

    def test_supplier_reliability_increases_effective_lead(self):
        item = {"stock": 0, "dailySales": 3, "history": [3], "leadDays": 4, "supplierReliability": 1}
        reliable = self.forecaster.forecast(item)
        unreliable = self.forecaster.forecast({**item, "supplierReliability": .5})
        self.assertEqual(reliable["effectiveLeadDays"], 4)
        self.assertEqual(unreliable["effectiveLeadDays"], 8)
        self.assertEqual(unreliable["leadDemand"], reliable["leadDemand"] * 2)
        self.assertGreater(unreliable["safetyStock"], reliable["safetyStock"])

    def test_supplier_reliability_invalid_types_match_browser_default(self):
        item = {"stock": 0, "dailySales": 3, "history": [3], "leadDays": 4}
        for value in ("   ", [], [0.5], True, False, {}):
            with self.subTest(value=value):
                self.assertEqual(self.forecaster.forecast({**item, "supplierReliability": value})["effectiveLeadDays"], 4)
        self.assertEqual(self.forecaster.forecast({**item, "supplierReliability": "0.5"})["effectiveLeadDays"], 8)

    def test_target_quantity_is_always_an_integer(self):
        for item in (
            {"stock": 1.5, "dailySales": 3, "history": [3], "leadDays": 2},
            {"stock": 1.5, "dailySales": 3, "history": [3], "leadDays": 2, "expiryDays": 1},
        ):
            self.assertIsInstance(self.forecaster.forecast(item)["targetQty"], int)

    def test_missing_negative_and_invalid_inputs_are_safe(self):
        result = self.forecaster.forecast({"stock": -3, "dailySales": -2, "history": [-4, "bad"], "leadDays": -5}, -2)
        self.assertEqual(result["dailyDemand"], 0)
        self.assertEqual(result["leadDemand"], 0)
        self.assertEqual(result["targetQty"], 0)
        self.assertEqual(result["daysCover"], float("inf"))


if __name__ == "__main__":
    unittest.main()
