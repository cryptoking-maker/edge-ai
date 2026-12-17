const assert = require("node:assert/strict");
const { getSweepStatus } = require("../lib/sweep-status.cjs");

const up = { direction: "up", candleIndex: 10 };

// Active on its own candle and the next two.
assert.equal(getSweepStatus([up], 10).status, "up");
assert.equal(getSweepStatus([up], 11).status, "up");
assert.equal(getSweepStatus([up], 12).status, "up");
console.log("PASS: Sweep remains active for the agreed candles");

// Expires on the third subsequent candle.
assert.equal(getSweepStatus([up], 13).status, "wait");
assert.equal(getSweepStatus([up], 13).reason, "no active sweep");
console.log("PASS: Sweep expires after two subsequent candles");

const down = { direction: "down", candleIndex: 12 };

assert.equal(getSweepStatus([down], 12).status, "down");
console.log("PASS: Downward sweep remains active");

const conflict = getSweepStatus([up, down], 12);
assert.equal(conflict.status, "wait");
assert.equal(conflict.reason, "conflicting sweeps");
console.log("PASS: Conflicting active sweeps produce wait");

assert.equal(getSweepStatus([], 12).status, "wait");
assert.throws(
  () => getSweepStatus([{ direction: "up", candleIndex: 13 }], 12),
  RangeError
);
console.log("PASS: Empty list handled and future sweep rejected");