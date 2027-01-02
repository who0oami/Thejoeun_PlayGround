"""Direct hourly Ridge forecasts. All timestamps are Unix seconds."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from math import cos, floor, sin, tau

from parking_store import KST

HOUR = 3600
DAY = 24 * HOUR
HORIZONS = range(1, 9)


class NotReady(RuntimeError):
    """No trustworthy forecast is available for this input."""


@dataclass(frozen=True)
class Observation:
    available: int
    capacity: int
    entries: int | None = None


Series = dict[int, Observation]


def features(series: Series, when: int, hours: int) -> list[float]:
    # Never read the target observation here. Calendar fields are known in advance.
    try:
        now, prev, older = (series[when - lag * HOUR] for lag in range(3))
    except KeyError as exc:
        raise NotReady("현재와 1·2시간 전 기록이 모두 필요합니다.") from exc
    cap = now.capacity
    if prev.capacity != cap or older.capacity != cap:
        raise NotReady("주차 면수가 바뀌어 새 기록을 수집하고 있습니다.")
    x = [now.available / cap, (now.available - prev.available) / cap,
         (prev.available - older.available) / cap]
    if now.entries is not None:
        if prev.entries is None:
            raise NotReady("직전 입차 기록이 없습니다.")
        x.extend([now.entries / cap, prev.entries / cap])
    target = datetime.fromtimestamp(when + hours * HOUR, KST)
    phase = tau * (target.hour + target.minute / 60) / 24
    weekend = float(target.weekday() >= 5)
    x.append(weekend)
    for k in (1, 2, 3):
        a, b = sin(k * phase), cos(k * phase)
        x.extend([a, b, weekend * a, weekend * b])
    return x


def predict(weights: dict, x: list[float], capacity: int) -> int:
    if weights["capacity"] != capacity or len(weights["coef"]) != len(x):
        raise NotReady("관측값과 모델 기준이 달라 재학습이 필요합니다.")
    rate = weights["intercept"] + sum(a * b for a, b in zip(weights["coef"], x))
    return max(0, min(capacity, round(rate * capacity)))


def fit(series: Series, cutoff: int, hours: int) -> dict:
    """Train only on labels strictly before cutoff. Test at origins >= cutoff."""
    import numpy as np
    from sklearn.linear_model import Ridge
    from sklearn.preprocessing import StandardScaler

    last_train = max((t for t in series if t < cutoff), default=None)
    if last_train is None:
        raise NotReady("학습 기간의 기록이 없습니다.")
    cap = series[last_train].capacity
    train, test = [], []
    for t in sorted(series):
        end = t + hours * HOUR
        if end not in series or series[end].capacity != cap or series[t].capacity != cap:
            continue
        try:
            x = features(series, t, hours)
        except NotReady:
            continue
        row = (x, series[end].available, series[t].available)
        if end < cutoff:
            train.append(row)
        elif t >= cutoff:
            test.append(row)
    if len(train) < 200 or len(test) < 48:
        raise NotReady("학습과 검증에 필요한 관측 기록이 부족합니다.")

    scaler = StandardScaler()
    X = scaler.fit_transform([x for x, _, _ in train])
    y = np.array([value for _, value, _ in train]) / cap
    ridge = Ridge(alpha=1.0).fit(X, y)
    # Fold standardization into the weights so serving needs no pickle or sklearn.
    coef = ridge.coef_ / scaler.scale_
    weights = {"capacity": cap, "coef": coef.tolist(),
               "intercept": float(ridge.intercept_ - coef @ scaler.mean_)}
    actual = np.array([value for _, value, _ in test])
    current = np.array([value for _, _, value in test])
    forecast = np.array([predict(weights, x, cap) for x, _, _ in test])
    # Match Swift's rounding to nearest, ties away from zero.
    rule = np.maximum(0, current - floor(cap * 0.025 * hours + 0.5))

    def mae(values):
        return round(float(np.mean(np.abs(values - actual))), 2)

    weights["metrics"] = {
        "train": len(train), "test": len(test), "mae": mae(forecast),
        "unchanged_mae": mae(current), "old_rule_mae": mae(rule),
    }
    return weights


def train(series: Series, cutoff: int) -> dict:
    return {str(hours): fit(series, cutoff, hours) for hours in HORIZONS}
