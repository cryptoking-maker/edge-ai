const { countAreaReactions } = require("./area-reactions.cjs");

function selectReactionLevels(candles, areas, atr, referencePrice) {
  if (!Array.isArray(candles) || !Array.isArray(areas)) {
    throw new TypeError("Candles and areas must be arrays.");
  }

  if (!Number.isFinite(atr) || atr <= 0) {
    throw new RangeError("ATR must be positive and finite.");
  }

  if (!Number.isFinite(referencePrice) || referencePrice <= 0) {
    throw new RangeError("Reference price must be positive and finite.");
  }

  const evaluated = areas.map((area) => {
    if (
      !area ||
      !Array.isArray(area.points) ||
      area.points.length === 0 ||
      area.points.some(
        (point) =>
          !Number.isInteger(point.index) ||
          point.index < 0 ||
          point.index + 2 >= candles.length
      )
    ) {
      throw new RangeError("Invalid area points.");
    }

    // The first point is confirmed after its second following candle.
    // Start counting with the candle after that confirmation.
    const firstPointIndex = Math.min(
      ...area.points.map((point) => point.index)
    );
    const startIndex = firstPointIndex + 3;

    const result = countAreaReactions(
      candles,
      area,
      atr,
      startIndex
    );

    return {
      ...area,
      ...result,
      rating: result.reactions >= 2 ? "powerful" : "weak",
    };
  });

  function choose(type) {
    const eligible = evaluated
      .filter((area) => {
        if (area.type !== type || area.broken) return false;

        return type === "high"
          ? area.min > referencePrice
          : area.max < referencePrice;
      })
      .map((area) => ({
        ...area,
        distanceInAtr:
          type === "high"
            ? (area.min - referencePrice) / atr
            : (referencePrice - area.max) / atr,
      }))
      .filter((area) => area.distanceInAtr <= 10)
      .sort((a, b) => a.distanceInAtr - b.distanceInAtr);

    return (
      eligible.find((area) => area.rating === "powerful") ||
      eligible[0] ||
      null
    );
  }

  return {
    above: choose("high"),
    below: choose("low"),
  };
}

module.exports = { selectReactionLevels };
