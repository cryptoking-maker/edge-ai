function selectLevels(candidates, referencePrice) {
  if (!Array.isArray(candidates)) {
    throw new TypeError("Candidates must be an array.");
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
      !["powerful", "weak"].includes(candidate.rating) ||
      typeof candidate.broken !== "boolean"
    ) {
      throw new RangeError("Invalid candidate.");
    }
  }

  function choose(type, onSide, distance) {
    const eligible = candidates
      .filter(
        (candidate) =>
          candidate.type === type &&
          !candidate.broken &&
          onSide(candidate.price)
      )
      .slice()
      .sort((a, b) => distance(a.price) - distance(b.price));

    return (
      eligible.find((candidate) => candidate.rating === "powerful") ||
      eligible[0] ||
      null
    );
  }

  return {
    above: choose(
      "high",
      (price) => price > referencePrice,
      (price) => price - referencePrice
    ),
    below: choose(
      "low",
      (price) => price < referencePrice,
      (price) => referencePrice - price
    ),
  };
}

module.exports = { selectLevels };