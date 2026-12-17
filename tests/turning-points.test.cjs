const assert = require("node:assert/strict");
const { findTurningPoints } = require("../lib/turning-points.cjs");

function candle(high, low, index) {
  return {
    high: String(high),
    low: String(low),
    openTime: `candle-${index}-open`,
    closeTime: `candle-${index}-close`,
  };
}

const candles = [
  candle(10, 6, 0),
  candle(11, 5, 1),
  candle(15, 1, 2),
  candle(12, 4, 3),
  candle(11, 5, 4),
];

const points = findTurningPoints(candles);

assert.equal(points.length, 2);
assert.equal(points[0].type, "high");
assert.equal(points[0].price, 15);
assert.equal(points[1].type, "low");
assert.equal(points[1].price, 1);
assert.equal(points[0].confirmedAt, "candle-4-close");

console.log("PASS: Confirmed high and low found");

const incomplete = findTurningPoints(candles.slice(0, 4));
assert.equal(incomplete.length, 0);

console.log("PASS: Point not confirmed without two later candles");

const equalHigh = [
  candle(10, 6, 0),
  candle(11, 5, 1),
  candle(15, 4, 2),
  candle(15, 4, 3),
  candle(11, 5, 4),
];

assert.equal(
  findTurningPoints(equalHigh).some((point) => point.type === "high"),
  false
);

console.log("PASS: Equal highs are not treated as a strict turning point");

assert.throws(() => findTurningPoints(null), TypeError);

console.log("PASS: Invalid input rejected");