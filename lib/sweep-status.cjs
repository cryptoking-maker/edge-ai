function getSweepStatus(sweeps, latestIndex) {
  if (!Array.isArray(sweeps)) {
    throw new TypeError("Sweeps must be an array.");
  }

  if (!Number.isInteger(latestIndex) || latestIndex < 0) {
    throw new RangeError("Latest index must be a non-negative integer.");
  }

  for (const sweep of sweeps) {
    if (
      !sweep ||
      !["up", "down"].includes(sweep.direction) ||
      !Number.isInteger(sweep.candleIndex) ||
      sweep.candleIndex < 0 ||
      sweep.candleIndex > latestIndex
    ) {
      throw new RangeError("Invalid sweep.");
    }
  }

  const active = sweeps.filter(
    (sweep) => latestIndex - sweep.candleIndex <= 2
  );

  const hasUp = active.some((sweep) => sweep.direction === "up");
  const hasDown = active.some((sweep) => sweep.direction === "down");

  if (hasUp && hasDown) {
    return { status: "wait", reason: "conflicting sweeps", active };
  }

  if (hasUp) {
    return { status: "up", reason: "active upward sweep", active };
  }

  if (hasDown) {
    return { status: "down", reason: "active downward sweep", active };
  }

  return { status: "wait", reason: "no active sweep", active };
}

module.exports = { getSweepStatus };