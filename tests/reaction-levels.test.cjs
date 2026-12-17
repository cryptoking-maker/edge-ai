const assert = require("node:assert/strict");
const { selectReactionLevels } = require("../lib/reaction-levels.cjs");

function candle(high, low, close) {
  return { high, low, close };
}

function area(type, min, max, index = 0) {
  return {
    type,
    min,
    max,
    price: (min + max) / 2,
    pointCount: 1,
    points: [{ type, price: min, index }],
  };
}

// First point is confirmed at index 2; counting starts at index 3.
const candles = [
  candle(102, 98, 100),
  candle(102, 98, 100),
  candle(102, 98, 100),
  candle(110, 108, 109), // high-area touch
  candle(108, 105, 106), // first 2-ATR move away
  candle(110, 108, 109), // new touch
  candle(108, 105, 106), // second 2-ATR move away
];

const high = area("high", 109, 110);
const result = selectReactionLevels(candles, [high], 2, 100);

assert.equal(result.above.reactions, 2);
assert.equal(result.above.rating, "powerful");
assert.equal(result.below, null);
console.log("PASS: Separate reactions produce a powerful level");

const oneReaction = selectReactionLevels(
  candles.slice(0, 5),
  [high],
  2,
  100
);

assert.equal(oneReaction.above.reactions, 1);
assert.equal(oneReaction.above.rating, "weak");
console.log("PASS: One reaction remains weak");

const brokenCandles = [
  ...candles,
  candle(112, 109, 111),
];

const broken = selectReactionLevels(
  brokenCandles,
  [high],
  2,
  100
);

assert.equal(broken.above, null);
console.log("PASS: Broken area is not selected");

const far = area("high", 130, 131);
const distanceResult = selectReactionLevels(
  candles,
  [far],
  2,
  100
);

assert.equal(distanceResult.above, null);
console.log("PASS: Area beyond 10 ATR is not selected");

const low = area("low", 90, 91);
const lowCandles = [
  candle(102, 98, 100),
  candle(102, 98, 100),
  candle(102, 98, 100),
  candle(92, 90, 91),
  candle(95, 92, 94),
];

const lowResult = selectReactionLevels(
  lowCandles,
  [low],
  2,
  100
);

assert.equal(lowResult.below.reactions, 1);
assert.equal(lowResult.below.rating, "weak");
console.log("PASS: Low area is evaluated below price");

assert.throws(
  () => selectReactionLevels(candles, [high], 0, 100),
  RangeError
);
console.log("PASS: Invalid ATR rejected");
