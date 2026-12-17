const { analyzeTimeframe } = require("../lib/analyze-timeframe.cjs");
const { compareTimeframes } = require("../lib/compare-timeframes.cjs");

const WINDOW = 1000;
const CHECK = 100;
const cutoff = Date.now();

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

const styles = [
  {
    name: "Intraday",
    lower: ["15m", 15 * 60 * 1000],
    higher: ["1h", 60 * 60 * 1000],
  },
  {
    name: "Swing",
    lower: ["4h", 4 * 60 * 60 * 1000],
    higher: ["1d", 24 * 60 * 60 * 1000],
  },
];

async function fetchBatch(market, interval, endTime) {
  const url = new URL(market.base);
  url.searchParams.set("symbol", market.symbol);
  url.searchParams.set("interval", interval);
  url.searchParams.set("limit", "1000");
  url.searchParams.set("endTime", String(endTime));

  const response = await fetch(url, {
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`Binance returned HTTP ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Empty or invalid candle response.");
  }

  return data;
}

async function loadCandles(market, interval, duration) {
  const latest = await fetchBatch(market, interval, cutoff);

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

  for (let i = 0; i < data.length; i++) {
    const candle = data[i];

    if (!Array.isArray(candle) || candle.length < 7) {
      throw new Error("Invalid candle format.");
    }

    const values = candle.slice(1, 6);

    if (
      !Number.isSafeInteger(candle[0]) ||
      !Number.isSafeInteger(candle[6]) ||
      candle[6] !== candle[0] + duration - 1 ||
      values.some(
        (value) =>
          typeof value !== "string" ||
          value.trim() === "" ||
          !Number.isFinite(Number(value))
      )
    ) {
      throw new Error("Invalid candle values.");
    }

    const [open, high, low, close, volume] = values.map(Number);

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

    if (i > 0 && candle[0] - data[i - 1][0] !== duration) {
      throw new Error("Missing or unordered candle intervals.");
    }
  }

  const completed = data.filter((candle) => candle[6] < cutoff);

  if (completed.length < WINDOW + CHECK) {
    throw new Error("Not enough completed history.");
  }

  const latestClose = completed[completed.length - 1][6];

  if (cutoff - latestClose > 2 * duration) {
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

async function checkStyle(market, style) {
  const lower = await loadCandles(
    market,
    style.lower[0],
    style.lower[1]
  );

  const higher = await loadCandles(
    market,
    style.higher[0],
    style.higher[1]
  );

  const start = lower.length - CHECK;
  let previousStatus = null;
  let upwardPeriods = 0;
  let downwardPeriods = 0;
  let upBars = 0;
  let downBars = 0;
  let waitBars = 0;

  // Include one earlier bar to avoid counting an already-active
  // direction as a new period at the start.
  for (let i = start - 1; i < lower.length; i++) {
    const moment = Date.parse(lower[i].closeTime);

    const lowerWindow = lower.slice(
      i + 1 - WINDOW,
      i + 1
    );

    const higherWindow = higher
      .filter((candle) => Date.parse(candle.closeTime) <= moment)
      .slice(-WINDOW);

    if (
      lowerWindow.length !== WINDOW ||
      higherWindow.length !== WINDOW
    ) {
      throw new Error("Not enough earlier candles for a window.");
    }

    const lowerResult = analyzeTimeframe(lowerWindow);
    const higherResult = analyzeTimeframe(higherWindow);
    const combined = compareTimeframes(lowerResult, higherResult);

    if (!["up", "down", "wait"].includes(combined.status)) {
      throw new Error(`Unexpected status: ${combined.status}`);
    }

    if (i >= start) {
      if (combined.status === "up") {
        upBars++;
        if (previousStatus !== "up") upwardPeriods++;
      } else if (combined.status === "down") {
        downBars++;
        if (previousStatus !== "down") downwardPeriods++;
      } else {
        waitBars++;
      }
    }

    previousStatus = combined.status;
  }

  console.log(`\n${market.name} — ${style.name}`);
  console.log("Timeframes:", style.lower[0], "+", style.higher[0]);
  console.log("Period start:", lower[start].openTime);
  console.log("Period end:", lower[lower.length - 1].closeTime);
  console.log("Lower-timeframe candles checked:", CHECK);
  console.log("New upward periods:", upwardPeriods);
  console.log("New downward periods:", downwardPeriods);
  console.log("Candles showing upward:", upBars);
  console.log("Candles showing downward:", downBars);
  console.log("Candles showing wait:", waitBars);
}

async function main() {
  console.log("Shared cutoff:", new Date(cutoff).toISOString());

  for (const style of styles) {
    for (const market of markets) {
      if (
        style.name === "Swing" &&
        market.symbol === "PAXGUSDT"
      ) {
        console.log("\nPAXG/USDT Perpetual — Swing: skipped");
        continue;
      }

      try {
        await checkStyle(market, style);
      } catch (error) {
        console.log(
          `\n${market.name} — ${style.name}: unavailable — ${error.message}`
        );
      }
    }
  }
}

main().catch((error) => {
  console.error("Test failed:", error.message);
  process.exitCode = 1;
});