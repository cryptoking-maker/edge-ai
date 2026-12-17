const { findTurningPoints } = require("./turning-points.cjs");
const { calculateAtr } = require("./atr.cjs");
const { groupPriceAreas } = require("./price-areas.cjs");
const { findSweeps } = require("./sweeps.cjs");
const { getSweepStatus } = require("./sweep-status.cjs");

function analyzeAt(candles, candleIndex) {
  if (!Array.isArray(candles)) {
    throw new TypeError("Candles must be an array.");
  }

  if (
    !Number.isInteger(candleIndex) ||
    candleIndex < 15 ||
    candleIndex >= candles.length
  ) {
    throw new RangeError("Not enough earlier candles to analyze.");
  }

  // Only candles before the candle being checked are used
  // to calculate ATR and construct confirmed levels.
  const history = candles.slice(0, candleIndex);

  const atr = calculateAtr(history, 14);
  const points = findTurningPoints(history);
  const areas = groupPriceAreas(points, atr);

  const sweeps = findSweeps(candles[candleIndex], areas).map(
    (sweep) => ({
      ...sweep,
      candleIndex,
    })
  );

  return {
    candleIndex,
    atr,
    areas,
    sweeps,
  };
}

function analyzeTimeframe(candles) {
  if (!Array.isArray(candles)) {
    throw new TypeError("Candles must be an array.");
  }

  // We check the latest candle and its two predecessors.
  // Each needs at least 15 earlier candles for the ATR.
  if (candles.length < 18) {
    throw new RangeError("At least 18 completed candles are required.");
  }

  const latestIndex = candles.length - 1;
  const results = [];

  for (let i = latestIndex - 2; i <= latestIndex; i++) {
    results.push(analyzeAt(candles, i));
  }

  const sweeps = results.flatMap((result) => result.sweeps);
  const status = getSweepStatus(sweeps, latestIndex);

  return {
    ...status,
    latestCandleCloseTime: candles[latestIndex].closeTime,
    checkedCandles: results.length,
  };
}

module.exports = { analyzeAt, analyzeTimeframe };