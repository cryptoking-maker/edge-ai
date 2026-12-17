function findTurningPoints(candles) {
  if (!Array.isArray(candles)) {
    throw new TypeError("Candles must be an array.");
  }

  const points = [];

  for (let i = 2; i < candles.length - 2; i++) {
    const current = candles[i];
    const neighbors = [
      candles[i - 2],
      candles[i - 1],
      candles[i + 1],
      candles[i + 2],
    ];

    const high = Number(current.high);
    const low = Number(current.low);

    const isHigh = neighbors.every(
      (candle) => high > Number(candle.high)
    );

    const isLow = neighbors.every(
      (candle) => low < Number(candle.low)
    );

    if (isHigh) {
      points.push({
        type: "high",
        index: i,
        price: high,
        openTime: current.openTime,
        confirmedAt: candles[i + 2].closeTime,
      });
    }

    if (isLow) {
      points.push({
        type: "low",
        index: i,
        price: low,
        openTime: current.openTime,
        confirmedAt: candles[i + 2].closeTime,
      });
    }
  }

  return points;
}

module.exports = { findTurningPoints };