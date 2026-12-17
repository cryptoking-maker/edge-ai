const assert = require("node:assert/strict");
const { calculateAtr } = require("../lib/atr.cjs");

function candle(high, low, close) {
  return {
    high: String(high),
    low: String(low),
    close: String(close),
  };
}

// True ranges for the last three candles are 4, 6 and 8.
const candles = [
  candle(10, 8, 9),
  candle(12, 8, 10),
  candle(14, 8, 12),
  candle(18, 10, 15),
];

assert.equal(calculateAtr(candles, 3), 6);
console.log("PASS: Simple average of true ranges calculated");

// Previous close is 9; the next candle gaps up to 15–17.
// Its true range is 8, not just its high-low range of 2.
const gapCandles = [
  candle(10, 8, 9),
  candle(17, 15, 16),
];

assert.equal(calculateAtr(gapCandles, 1), 8);
console.log("PASS: Gap from previous close included");

assert.throws(
  () => calculateAtr(candles, 14),
  RangeError
);
console.log("PASS: Insufficient candles rejected");

assert.throws(
  () => calculateAtr(candles, 0),
  RangeError
);
console.log("PASS: Invalid period rejected");

const invalid = [
  candle(10, 8, 9),
  candle(7, 8, 8),
];

assert.throws(
  () => calculateAtr(invalid, 1),
  RangeError
);
console.log("PASS: Invalid candle rejected");