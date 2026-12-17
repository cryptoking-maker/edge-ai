const assert = require("node:assert/strict");
const { compareTimeframes } = require("../lib/compare-timeframes.cjs");

const up = { status: "up" };
const down = { status: "down" };
const wait = { status: "wait" };

assert.equal(compareTimeframes(up, up).status, "up");
console.log("PASS: Matching upward readings");

assert.equal(compareTimeframes(down, down).status, "down");
console.log("PASS: Matching downward readings");

assert.equal(compareTimeframes(up, down).status, "wait");
console.log("PASS: Opposite readings produce wait");

assert.equal(compareTimeframes(up, wait).status, "wait");
assert.equal(compareTimeframes(wait, wait).status, "wait");
console.log("PASS: Incomplete agreement produces wait");

assert.equal(compareTimeframes(null, up).status, "unavailable");
assert.equal(
  compareTimeframes({ status: "unknown" }, up).status,
  "unavailable"
);
console.log("PASS: Unavailable or invalid reading handled");