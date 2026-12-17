function compareTimeframes(first, second) {
  const validStatuses = ["up", "down", "wait"];

  if (
    !first ||
    !second ||
    !validStatuses.includes(first.status) ||
    !validStatuses.includes(second.status)
  ) {
    return {
      status: "unavailable",
      reason: "One or both timeframe analyses are unavailable.",
    };
  }

  if (first.status === "up" && second.status === "up") {
    return {
      status: "up",
      reason: "Both timeframes have an active upward sweep.",
    };
  }

  if (first.status === "down" && second.status === "down") {
    return {
      status: "down",
      reason: "Both timeframes have an active downward sweep.",
    };
  }

  return {
    status: "wait",
    reason: "The timeframes do not have matching active sweeps.",
  };
}

module.exports = { compareTimeframes };