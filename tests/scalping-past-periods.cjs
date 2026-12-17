const { analyzeTimeframe } = require("../lib/analyze-timeframe.cjs");
const { compareTimeframes } = require("../lib/compare-timeframes.cjs");

const TEST_MINUTES = 900;
const daysAgo = Number(process.env.DAYS_AGO);
if (!Number.isInteger(daysAgo) || daysAgo <= 0) {
  throw new Error("Set DAYS_AGO to a positive whole number.");
}
const cutoff = Date.now() - daysAgo * 24 * 60 * 60 * 1000;
console.log("Historical cutoff:", new Date(cutoff).toISOString());
const WINDOW_SIZE = 1000;

const markets = [
  {
    name: "BTC/USDT Spot",
    symbol: "BTCUSDT",
    base: "https://api.binance.com/api/v3/klines",
  },
  {
    name: "ETH/USDT Spot",
    symbol: "ETHUSDT",
    base: "https://api.binance.com/api/v3/klines",
  },
  {
    name: "PAXG/USDT Perpetual",
    symbol: "PAXGUSDT",
    base: "https://fapi.binance.com/fapi/v1/klines",
  },
];

async function fetchBatch(market, interval, endTime) {
  const url = new URL(market.base);

  url.searchParams.set("symbol", market.symbol);
  url.searchParams.set("interval", interval);
  url.searchParams.set("limit", "1000");

  if (endTime !== undefined) {
    url.searchParams.set("endTime", String(endTime));
  }

  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Binance returned HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Unexpected or empty Binance response.");
  }

  return data;
}

async function loadCandles(market, interval, duration) {
  const latest = await fetchBatch(market, interval, cutoff - 1);

  if (
    !Array.isArray(latest[0]) ||
    !Number.isSafeInteger(latest[0][0])
  ) {
    throw new Error("Invalid first candle.");
  }

  const older = await fetchBatch(
    market,
    interval,
    latest[0][0] - 1
  );

  const data = [...older, ...latest];
  const now = cutoff;

  for (let i = 0; i < data.length; i++) {
    const candle = data[i];

    if (!Array.isArray(candle) || candle.length < 7) {
      throw new Error("Invalid candle format.");
    }

    const openTime = candle[0];
    const closeTime = candle[6];
    const rawValues = candle.slice(1, 6);

    if (
      !Number.isSafeInteger(openTime) ||
      !Number.isSafeInteger(closeTime) ||
      closeTime !== openTime + duration - 1 ||
      rawValues.some(
        (value) =>
          typeof value !== "string" ||
          value.trim() === "" ||
          !Number.isFinite(Number(value))
      )
    ) {
      throw new Error("Invalid candle values.");
    }

    const [open, high, low, close, volume] =
      rawValues.map(Number);

    if (
      low <= 0 ||
      high < low ||
      open < low ||
      open > high ||
      close < low ||
      close > high ||
      volume < 0
    ) {
      throw new Error("Invalid price or volume.");
    }

    if (
      i > 0 &&
      openTime - data[i - 1][0] !== duration
    ) {
      throw new Error("Missing or unordered candle intervals.");
    }
  }

  const completed = data.filter((candle) => candle[6] < now);

  if (completed.length < WINDOW_SIZE + TEST_MINUTES) {
    throw new Error("Not enough completed history for this test.");
  }

  const latestClose = completed[completed.length - 1][6];

  if (now - latestClose > 2 * duration) {
    throw new Error("Candle data appears stale.");
  }

  return completed.map((candle) => ({
    openTime: new Date(candle[0]).toISOString(),
    closeTime: new Date(candle[6]).toISOString(),
    high: candle[2],
    low: candle[3],
    close: candle[4],
  }));
}

async function checkMarket(market) {
  console.log("\nChecking", market.name, "...");

  const oneMinute = await loadCandles(market, "1m", 60000);
  const fiveMinute = await loadCandles(market, "5m", 300000);

  const start = oneMinute.length - TEST_MINUTES;

  let previousStatus = null;
  let upwardSetups = 0;
  let downwardSetups = 0;
  let upwardMinutes = 0;
  let downwardMinutes = 0;
  let waitingMinutes = 0;
  let checkedMinutes = 0;

  // Check the preceding minute so an already-active setup
  // is not counted as a new setup at the test start.
  for (let i = start - 1; i < oneMinute.length; i++) {
    const moment = Date.parse(oneMinute[i].closeTime);

    const oneWindow = oneMinute.slice(
      i + 1 - WINDOW_SIZE,
      i + 1
    );

    const availableFive = fiveMinute.filter(
      (candle) => Date.parse(candle.closeTime) <= moment
    );

    const fiveWindow = availableFive.slice(-WINDOW_SIZE);

    if (
      oneWindow.length !== WINDOW_SIZE ||
      fiveWindow.length !== WINDOW_SIZE
    ) {
      throw new Error(
        "Not enough earlier candles for a rolling window."
      );
    }

    const oneResult = analyzeTimeframe(oneWindow);
    const fiveResult = analyzeTimeframe(fiveWindow);

    const combined = compareTimeframes(
      oneResult,
      fiveResult
    );

    if (
      combined.status !== "up" &&
      combined.status !== "down" &&
      combined.status !== "wait"
    ) {
      throw new Error(
        `Unexpected or unavailable status: ${combined.status}`
      );
    }

    if (i >= start) {
      checkedMinutes++;

      if (combined.status === "wait") {
        waitingMinutes++;
      }

      if (combined.status === "up") {
        upwardMinutes++;

        if (previousStatus !== "up") {
          upwardSetups++;
        }
      }

      if (combined.status === "down") {
        downwardMinutes++;

        if (previousStatus !== "down") {
          downwardSetups++;
        }
      }
    }

    previousStatus = combined.status;
  }

  console.log("Period start:", oneMinute[start].openTime);
  console.log(
    "Period end:",
    oneMinute[oneMinute.length - 1].closeTime
  );
  console.log("Minutes checked:", checkedMinutes);
  console.log("Candles per timeframe per check:", WINDOW_SIZE);
  console.log("New upward setup periods:", upwardSetups);
  console.log("New downward setup periods:", downwardSetups);
  console.log("Minutes showing upward:", upwardMinutes);
  console.log("Minutes showing downward:", downwardMinutes);
  console.log("Minutes showing wait:", waitingMinutes);
}

async function main() {
  for (const market of markets) {
    try {
      await checkMarket(market);
    } catch (error) {
      console.log("Test unavailable:", error.message);
    }
  }
}

main();