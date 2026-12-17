function groupPriceAreas(points, atr) {
  if (!Array.isArray(points)) {
    throw new TypeError("Points must be an array.");
  }

  if (typeof atr !== "number" || !Number.isFinite(atr) || atr < 0) {
    throw new RangeError("ATR must be a finite, non-negative number.");
  }

  for (const point of points) {
    if (
      !point ||
      (point.type !== "high" && point.type !== "low") ||
      typeof point.price !== "number" ||
      !Number.isFinite(point.price) ||
      point.price <= 0
    ) {
      throw new RangeError("Invalid turning point.");
    }
  }

  const distance = atr / 2;
  const areas = [];

  for (const type of ["high", "low"]) {
    const sorted = points
      .filter((point) => point.type === type)
      .slice()
      .sort((a, b) => a.price - b.price);

    let group = [];

    function saveGroup() {
      if (group.length === 0) return;

      const min = group[0].price;
      const max = group[group.length - 1].price;
      const average =
        group.reduce((total, point) => total + point.price, 0) /
        group.length;

      areas.push({
        type,
        min,
        max,
        price: average,
        pointCount: group.length,
        strength: group.length >= 3 ? "major" : "smaller",
        points: group,
      });
    }

    for (const point of sorted) {
      if (
        group.length === 0 ||
        point.price - group[0].price <= distance
      ) {
        group.push(point);
      } else {
        saveGroup();
        group = [point];
      }
    }

    saveGroup();
  }

  return areas;
}

module.exports = { groupPriceAreas };