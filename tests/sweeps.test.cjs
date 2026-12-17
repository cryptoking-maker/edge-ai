const assert = require("node:assert/strict");
const { findSweeps } = require("../lib/sweeps.cjs");

const lowArea = {
  type: "low",
  min: 100,
  max: 102,
};

const highArea = {
  type: "high",
  min: 110,
  max: 112,
};

let result = findSweeps(
  { low: "99", high: "105", close: "103", openTime: "up-candle" },
  [lowArea]
);

assert.equal(result.length, 1);
assert.equal(result[0].direction, "up");
console.log("PASS: Upward sweep detected");

result = findSweeps(
  { low: "105", high: "113", close: "109", openTime: "down-candle" },
  [highArea]
);

assert.equal(result.length, 1);
assert.equal(result[0].direction, "down");
console.log("PASS: Downward sweep detected");

// Closing inside the low area is not enough for our strict rule.
result = findSweeps(
  { low: "99", high: "105", close: "101", openTime: "inside" },
  [lowArea]
);

assert.equal(result.length, 0);
console.log("PASS: Close inside the area is not a sweep");

// Merely touching the edge is not enough.
result = findSweeps(
  { low: "100", high: "105", close: "103", openTime: "touch" },
  [lowArea]
);

assert.equal(result.length, 0);
console.log("PASS: Touch without moving beyond the area rejected");

assert.throws(
  () => findSweeps({ low: 10, high: 9, close: 10 }, [lowArea]),
  RangeError
);

console.log("PASS: Invalid candle rejected");