function findSweeps(candle, areas) {
  if (!candle || !Array.isArray(areas)) {
    throw new TypeError("A candle and an array of areas are required.");
  }

  const low = Number(candle.low);
  const high = Number(candle.high);
  const close = Number(candle.close);

  if (
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    !Number.isFinite(close) ||
    low <= 0 ||
    high < low ||
    close < low ||
    close > high
  ) {
    throw new RangeError("Invalid candle values.");
  }

  const sweeps = [];

  for (const area of areas) {
    if (
      !area ||
      (area.type !== "high" && area.type !== "low") ||
      typeof area.min !== "number" ||
      typeof area.max !== "number" ||
      !Number.isFinite(area.min) ||
      !Number.isFinite(area.max) ||
      area.min <= 0 ||
      area.max < area.min
    ) {
      throw new RangeError("Invalid price area.");
    }

    if (area.type === "low" && low < area.min && close > area.max) {
      sweeps.push({
        direction: "up",
        area,
        candleTime: candle.openTime,
      });
    }

    if (area.type === "high" && high > area.max && close < area.min) {
      sweeps.push({
        direction: "down",
        area,
        candleTime: candle.openTime,
      });
    }
  }

  return sweeps;
}

module.exports = { findSweeps };