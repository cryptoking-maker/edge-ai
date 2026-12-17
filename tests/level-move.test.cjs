const assert = require("node:assert/strict");
const { measureLevelMove } = require("../lib/level-move.cjs");

const highPoint = { type: "high", index: 0, price: 100 };

const highCandles = [
  { high: 100, low: 98, close: 99 },
  { high: 99, low: 97, close: 98 },
  { high: 98, low: 95, close: 96 },
];

const highResult = measureLevelMove(highCandles, highPoint, 2);

assert.equal(highResult.largestMove, 5);
assert.equal(highResult.moveInAtr, 2.5);
assert.equal(highResult.rating, "powerful");
assert.equal(highResult.broken, false);
console.log("PASS: Downward move from a high measured");

const lowPoint = { type: "low", index: 0, price: 90 };

const lowCandles = [
  { high: 92, low: 90, close: 91 },
  { high: 92, low: 91, close: 91 },
  { high: 93, low: 91, close: 92 },
];

const lowResult = measureLevelMove(lowCandles, lowPoint, 2);

assert.equal(lowResult.largestMove, 3);
assert.equal(lowResult.rating, "weak");
console.log("PASS: Upward move from a low measured");

const brokenCandles = [
  { high: 100, low: 98, close: 99 },
  { high: 99, low: 98, close: 98 },
  { high: 102, low: 97, close: 101 },
  { high: 101, low: 80, close: 90 },
];

const brokenResult = measureLevelMove(brokenCandles, highPoint, 2);

assert.equal(brokenResult.largestMove, 2);
assert.equal(brokenResult.broken, true);
console.log("PASS: Measurement stops at a close beyond the level");

assert.throws(
  () => measureLevelMove(highCandles, highPoint, 0),
  RangeError
);

assert.throws(
  () => measureLevelMove(highCandles.slice(0, 2), highPoint, 2),
  RangeError
);

console.log("PASS: Invalid ATR and unconfirmed point rejected");