const assert = require("node:assert/strict");
const { countAreaReactions } = require("../lib/area-reactions.cjs");

const highArea = { type: "high", min: 100, max: 101 };

// Touch, move away, return to touch, then move away again.
const twoReactions = [
  { high: 100.5, low: 99, close: 100 },
  { high: 99, low: 97, close: 98 },
  { high: 100.5, low: 99, close: 100 },
  { high: 99, low: 97, close: 98 },
];

const result = countAreaReactions(twoReactions, highArea, 1, 0);

assert.equal(result.reactions, 2);
assert.equal(result.broken, false);
console.log("PASS: Separate touches and moves counted");

// A touch and a large move in one candle cannot establish their order.
const sameCandle = [
  { high: 100.5, low: 97, close: 99 },
];

assert.equal(
  countAreaReactions(sameCandle, highArea, 1, 0).reactions,
  0
);
console.log("PASS: Same-candle touch and move not counted");

// A close above a high area stops the measurement.
const broken = [
  { high: 100.5, low: 99, close: 100 },
  { high: 102, low: 98, close: 101.5 },
  { high: 99, low: 97, close: 98 },
];

const brokenResult = countAreaReactions(broken, highArea, 1, 0);

assert.equal(brokenResult.broken, true);
assert.equal(brokenResult.breakIndex, 1);
assert.equal(brokenResult.reactions, 0);
console.log("PASS: Close through area stops counting");

// Low areas measure upward moves.
const lowArea = { type: "low", min: 90, max: 91 };

const lowCandles = [
  { high: 92, low: 90.5, close: 91 },
  { high: 94, low: 92, close: 93 },
];

assert.equal(
  countAreaReactions(lowCandles, lowArea, 1, 0).reactions,
  1
);
console.log("PASS: Upward reaction from low area counted");

// Candles before startIndex are ignored.
assert.equal(
  countAreaReactions(twoReactions, highArea, 1, 2).reactions,
  1
);
console.log("PASS: Earlier candles ignored");

assert.throws(
  () => countAreaReactions(twoReactions, highArea, 0, 0),
  RangeError
);
assert.throws(
  () => countAreaReactions(twoReactions, highArea, 1, -1),
  RangeError
);
console.log("PASS: Invalid inputs rejected");