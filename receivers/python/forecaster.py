from math import ceil, sqrt


def _non_negative(value):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return 0.0
    return max(0.0, number) if number == number and number != float("inf") else 0.0


class DemandForecaster:
    # Receiver surface: forecast(item, target_days=7)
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
        days = _non_negative(target_days)
        stock = _non_negative(item.get("stock", 0))
        cover = stock / demand if demand else float("inf")
        safety = ceil(demand * sqrt(lead) * .8)
        return {
            "dailyDemand": demand,
            "leadDemand": demand * lead,
            "safetyStock": safety,
            "daysCover": cover,
            "risk": "high" if cover <= lead else "watch" if cover <= lead + 3 else "healthy",
            "targetQty": max(0, ceil(demand * (days + lead) + safety - stock)),
        }
