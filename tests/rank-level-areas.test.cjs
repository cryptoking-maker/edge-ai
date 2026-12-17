const assert = require("node:assert/strict");
const { rankLevelAreas } = require("../lib/rank-level-areas.cjs");

const candidates = [
  { type: "high", price: 101, moveInAtr: 3, broken: false },
  { type: "high", price: 105, moveInAtr: 3, broken: false },
  { type: "high", price: 105.2, moveInAtr: 2.5, broken: false },
  { type: "high", price: 105.3, moveInAtr: 4, broken: true },

  { type: "low", price: 99, moveInAtr: 1, broken: false },
  { type: "low", price: 95, moveInAtr: 3, broken: true },
];

const result = rankLevelAreas(candidates, 1, 100);

assert.equal(result.above.min, 105);
assert.equal(result.above.max, 105.2);
assert.equal(result.above.rating, "powerful");
assert.equal(result.above.strongReactions, 2);
assert.equal(result.above.pointCount, 2);
console.log("PASS: Repeated unbroken reactions selected above");

assert.equal(result.below.min, 99);
assert.equal(result.below.rating, "weak");
console.log("PASS: Weak area used when no powerful area is available");

assert.deepEqual(rankLevelAreas([], 1, 100), {
  above: null,
  below: null,
});
console.log("PASS: Missing areas are not invented");

assert.throws(() => rankLevelAreas(candidates, 0, 100), RangeError);
assert.throws(
  () => rankLevelAreas([{ type: "high", price: 101 }], 1, 100),
  RangeError
);
console.log("PASS: Invalid inputs rejected");