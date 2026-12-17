function calculateAtr(candles, period = 14) {
  if (!Array.isArray(candles)) {
    throw new TypeError("Candles must be an array.");
  }

  if (!Number.isInteger(period) || period < 1) {
    throw new RangeError("Period must be a positive integer.");
  }

  if (candles.length < period + 1) {
    throw new RangeError("Not enough candles to calculate ATR.");
  }

  const start = candles.length - period;
  let total = 0;

  for (let i = start; i < candles.length; i++) {
    const high = Number(candles[i].high);
    const low = Number(candles[i].low);
    const previousClose = Number(candles[i - 1].close);

    if (
      !Number.isFinite(high) ||
      !Number.isFinite(low) ||
      !Number.isFinite(previousClose) ||
      high <= 0 ||
      low <= 0 ||
      previousClose <= 0 ||
      high < low
    ) {
      throw new RangeError("Invalid candle values.");
    }

    const trueRange = Math.max(
      high - low,
      Math.abs(high - previousClose),
      Math.abs(low - previousClose)
    );

    total += trueRange;
  }

  return total / period;
}

module.exports = { calculateAtr };