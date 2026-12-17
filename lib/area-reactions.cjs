function countAreaReactions(candles, area, atr, startIndex) {
  if (!Array.isArray(candles)) {
    throw new TypeError("Candles must be an array.");
  }

  if (
    !area ||
    !["high", "low"].includes(area.type) ||
    !Number.isFinite(area.min) ||
    !Number.isFinite(area.max) ||
    area.min <= 0 ||
    area.max < area.min
  ) {
    throw new RangeError("Invalid area.");
  }

  if (!Number.isFinite(atr) || atr <= 0) {
    throw new RangeError("ATR must be positive and finite.");
  }

  if (
    !Number.isInteger(startIndex) ||
    startIndex < 0 ||
    startIndex > candles.length
  ) {
    throw new RangeError("Invalid start index.");
  }

  let awaitingMove = false;
  let reactions = 0;
  let broken = false;
  let breakIndex = null;

  for (let i = startIndex; i < candles.length; i++) {
    const candle = candles[i];

    if (!candle) {
      throw new RangeError("Invalid candle.");
    }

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

    // A close through the far edge breaks this area.
    if (
      (area.type === "high" && close > area.max) ||
      (area.type === "low" && close < area.min)
    ) {
      broken = true;
      breakIndex = i;
      break;
    }

    // Count a move only on a candle after the touch candle.
    if (awaitingMove) {
      const movedAway =
        area.type === "high"
          ? low <= area.min - 2 * atr
          : high >= area.max + 2 * atr;

      if (movedAway) {
        reactions++;
        awaitingMove = false;
      }

      // Do not use this same candle as a new touch:
      // candle data cannot tell us the order of intrabar moves.
      continue;
    }

    const touchesArea = high >= area.min && low <= area.max;

    if (touchesArea) {
      awaitingMove = true;
    }
  }

  return {
    reactions,
    broken,
    breakIndex,
    awaitingMove,
  };
}

module.exports = { countAreaReactions };