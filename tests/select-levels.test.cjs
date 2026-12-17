const assert = require("node:assert/strict");
const { selectLevels } = require("../lib/select-levels.cjs");

const candidates = [
  { type: "high", price: 101, rating: "weak", broken: false },
  { type: "high", price: 105, rating: "powerful", broken: false },
  { type: "high", price: 110, rating: "powerful", broken: false },
  { type: "high", price: 102, rating: "powerful", broken: true },

  { type: "low", price: 99, rating: "weak", broken: false },
  { type: "low", price: 95, rating: "weak", broken: false },
  { type: "low", price: 98, rating: "powerful", broken: true },
];

const result = selectLevels(candidates, 100);

assert.equal(result.above.price, 105);
console.log("PASS: Nearest unbroken powerful high selected");

assert.equal(result.below.price, 99);
console.log("PASS: Nearest weak low used when no powerful low exists");

assert.deepEqual(selectLevels([], 100), {
  above: null,
  below: null,
});
console.log("PASS: Missing levels are not invented");

assert.throws(() => selectLevels(candidates, 0), RangeError);
assert.throws(
  () => selectLevels([{ type: "high", price: 101 }], 100),
  RangeError
);
console.log("PASS: Invalid inputs rejected");