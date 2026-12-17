function measureLevelMove(candles, point, atr) {
  if (!Array.isArray(candles)) {
    throw new TypeError("Candles must be an array.");
  }

  if (
    !point ||
    !["high", "low"].includes(point.type) ||
    !Number.isInteger(point.index) ||
    point.index < 0 ||
    point.index + 2 >= candles.length ||
    !Number.isFinite(point.price) ||
    point.price <= 0
  ) {
    throw new RangeError("Invalid or unconfirmed turning point.");
  }

  if (!Number.isFinite(atr) || atr <= 0) {
    throw new RangeError("ATR must be positive and finite.");
  }

  let largestMove = 0;
  let broken = false;

  // Only inspect candles available in the supplied snapshot.
  for (let i = point.index + 1; i < candles.length; i++) {
    const candle = candles[i];
    const high = Number(candle.high);
    const low = Number(candle.low);
    const close = Number(candle.close);

    if (
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(close) ||
      low <= 0 ||
      high < low ||
      close < low ||
      close > high
    ) {
      throw new RangeError("Invalid candle.");
    }

    const closesBeyond =
      point.type === "high"
        ? close > point.price
        : close < point.price;

    if (closesBeyond) {
      broken = true;
      break;
    }

    const move =
      point.type === "high"
        ? point.price - low
        : high - point.price;

    largestMove = Math.max(largestMove, move);
  }

  const moveInAtr = largestMove / atr;

  return {
    largestMove,
    moveInAtr,
    rating: moveInAtr >= 2 ? "powerful" : "weak",
    broken,
  };
}

module.exports = { measureLevelMove };