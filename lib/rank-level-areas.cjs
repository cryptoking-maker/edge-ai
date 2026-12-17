const { groupPriceAreas } = require("./price-areas.cjs");

function rankLevelAreas(candidates, atr, referencePrice) {
  if (!Array.isArray(candidates)) {
    throw new TypeError("Candidates must be an array.");
  }

  if (!Number.isFinite(atr) || atr <= 0) {
    throw new RangeError("ATR must be positive and finite.");
  }

  if (!Number.isFinite(referencePrice) || referencePrice <= 0) {
    throw new RangeError("Reference price must be positive and finite.");
  }

  for (const candidate of candidates) {
    if (
      !candidate ||
      !["high", "low"].includes(candidate.type) ||
      !Number.isFinite(candidate.price) ||
      candidate.price <= 0 ||
      !Number.isFinite(candidate.moveInAtr) ||
      candidate.moveInAtr < 0 ||
      typeof candidate.broken !== "boolean"
    ) {
      throw new RangeError("Invalid candidate.");
    }
  }

  // Only unbroken points are included in this experiment.
  const unbroken = candidates.filter((point) => !point.broken);
  const areas = groupPriceAreas(unbroken, atr).map((area) => {
    const strongReactions = area.points.filter(
      (point) => point.moveInAtr >= 2
    ).length;

    return {
      ...area,
      strongReactions,
      rating: strongReactions >= 2 ? "powerful" : "weak",
    };
  });

  function choose(type, onSide, distance) {
    const eligible = areas
      .filter((area) => area.type === type && onSide(area))
      .sort((a, b) => distance(a) - distance(b));

    return (
      eligible.find((area) => area.rating === "powerful") ||
      eligible[0] ||
      null
    );
  }

  return {
    above: choose(
      "high",
      (area) => area.min > referencePrice,
      (area) => area.min - referencePrice
    ),
    below: choose(
      "low",
      (area) => area.max < referencePrice,
      (area) => referencePrice - area.max
    ),
  };
}

module.exports = { rankLevelAreas };