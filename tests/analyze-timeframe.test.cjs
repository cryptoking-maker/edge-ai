const assert = require("node:assert/strict");
const {
  analyzeAt,
  analyzeTimeframe,
} = require("../lib/analyze-timeframe.cjs");

function candle(index, low = 99, high = 103, close = 101) {
  return {
    openTime: `candle-${index}-open`,
    closeTime: `candle-${index}-close`,
    low: String(low),
    high: String(high),
    close: String(close),
  };
}

// A confirmed low at candle 8; candle 15 sweeps below it
// and closes back above it.
const candles = Array.from(
  { length: 19 },
  (_, index) => candle(index)
);

candles[8] = candle(8, 90, 103, 101);
candles[15] = candle(15, 89, 103, 101);

const atSweep = analyzeAt(candles, 15);

assert.equal(
  atSweep.sweeps.some((sweep) => sweep.direction === "up"),
  true
);
console.log("PASS: Earlier confirmed level produces an upward sweep");

// Changing candles after the checked candle must not change its result.
const changedFuture = candles.map((item) => ({ ...item }));
changedFuture[16] = candle(16, 50, 150, 100);
changedFuture[17] = candle(17, 40, 160, 100);

assert.deepEqual(
  analyzeAt(changedFuture, 15),
  atSweep
);
console.log("PASS: Later candles do not affect an earlier analysis");

const active = analyzeTimeframe(candles.slice(0, 18));
assert.equal(active.status, "up");
console.log("PASS: Sweep is active through two subsequent candles");

const expired = analyzeTimeframe(candles);
assert.equal(expired.status, "wait");
console.log("PASS: Sweep expires on the third subsequent candle");

assert.throws(
  () => analyzeTimeframe(candles.slice(0, 17)),
  RangeError
);
console.log("PASS: Insufficient history rejected");