from math import ceil, floor, sqrt


def _non_negative(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, number) if number == number and number != float("inf") else 0.0


class DemandForecaster:
    # Receiver surface: forecast(item, target_days=7) · expiryRisk(item)
    def forecast(self, item, target_days=7):
        daily_sales = _non_negative(item.get("dailySales", 0))
        raw_history = item.get("history") or [daily_sales]
        history = [_non_negative(value) for value in raw_history]
        history_mean = sum(history) / len(history) if history else 0
        scale = daily_sales / history_mean if history_mean else 0
        scaled_history = [value * scale for value in history]

        level = scaled_history[0] if scaled_history else daily_sales
        for value in scaled_history[1:]:
            level = .35 * value + .65 * level
        demand = max(0.0, level)
        lead = _non_negative(item.get("leadDays", 0))
        try:
            raw_reliability = item.get("supplierReliability", 1)
            if isinstance(raw_reliability, (int, float)) and not isinstance(raw_reliability, bool):
                reliability_value = float(raw_reliability)
            elif isinstance(raw_reliability, str) and raw_reliability.strip():
                reliability_value = float(raw_reliability)
            else:
                raise ValueError("invalid supplier reliability")
            reliability = min(1.0, max(.1, reliability_value)) if reliability_value == reliability_value and reliability_value not in (float("inf"), float("-inf")) else 1.0
        except (TypeError, ValueError):
            reliability = 1.0
        effective_lead = lead / reliability
        days = _non_negative(target_days)
        stock = _non_negative(item.get("stock", 0))
        cover = stock / demand if demand else float("inf")
        safety = ceil(demand * sqrt(effective_lead) * .8)
        target = int(max(0, ceil(demand * (days + effective_lead) + safety - stock)))
        expiry_days = _non_negative(item.get("expiryDays", 0))
        capped_target = min(target, max(0, floor(demand * expiry_days) - stock)) if expiry_days > 0 else target
        capped_target = int(capped_target)
        return {
            "dailyDemand": demand,
            "leadDemand": demand * effective_lead,
            "safetyStock": safety,
            "daysCover": cover,
            "effectiveLeadDays": effective_lead,
            "risk": "high" if cover <= effective_lead else "watch" if cover <= effective_lead + 3 else "healthy",
            "targetQty": capped_target,
            "expiryCapApplied": capped_target < target,
        }

    def expiryRisk(self, item):
        expiry_days = _non_negative(item.get("expiryDays", 0))
        if expiry_days <= 0:
            return {"expiryDays": 0, "projectedWaste": 0, "wasteValue": 0, "level": "none"}
        demand = self.forecast(item)["dailyDemand"]
        stock = _non_negative(item.get("stock", 0))
        price = _non_negative(item.get("price", 0))
        waste = max(0, ceil(stock - demand * expiry_days))
        return {
            "expiryDays": expiry_days,
            "projectedWaste": waste,
            "wasteValue": floor(waste * price * 100 + .5) / 100,
            "level": "high" if waste > 0 and expiry_days <= 2 else "watch" if waste > 0 else "healthy",
        }
