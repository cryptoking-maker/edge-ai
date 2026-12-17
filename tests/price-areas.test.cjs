const assert = require("node:assert/strict");
const { groupPriceAreas } = require("../lib/price-areas.cjs");

const points = [
  { type: "high", price: 100 },
  { type: "high", price: 101 },
  { type: "high", price: 102 },
  { type: "high", price: 103 },
  { type: "low", price: 101 },
];

// ATR 4 gives a grouping distance of 2.
const areas = groupPriceAreas(points, 4);

assert.equal(areas.length, 3);

assert.equal(areas[0].type, "high");
assert.equal(areas[0].min, 100);
assert.equal(areas[0].max, 102);
assert.equal(areas[0].price, 101);
assert.equal(areas[0].pointCount, 3);
assert.equal(areas[0].strength, "major");

assert.equal(areas[1].type, "high");
assert.equal(areas[1].price, 103);
assert.equal(areas[1].strength, "smaller");

assert.equal(areas[2].type, "low");
assert.equal(areas[2].price, 101);

console.log("PASS: Nearby points grouped and labelled");
console.log("PASS: Group width limited from its starting price");
console.log("PASS: Highs and lows kept separate");

assert.deepEqual(groupPriceAreas([], 4), []);
console.log("PASS: Empty point list handled");

assert.throws(() => groupPriceAreas(points, -1), RangeError);
assert.throws(
  () => groupPriceAreas([{ type: "high", price: NaN }], 4),
  RangeError
);
console.log("PASS: Invalid ATR and point rejected");