const { analyzeAt } = require("../lib/analyze-timeframe.cjs");

const WINDOW_SIZE = 1000;
const CHECK_CANDLES = 100;
const MAX_EXAMPLES = 3;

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

const intervals = [
  { name: "1m", duration: 60000 },
  { name: "5m", duration: 300000 },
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

async function loadCandles(market, interval) {
  const latest = await fetchBatch(market, interval.name);

  if (
    !Array.isArray(latest[0]) ||
    !Number.isSafeInteger(latest[0][0])
  ) {
    throw new Error("Invalid first candle.");
  }

  const older = await fetchBatch(
    market,
    interval.name,
    latest[0][0] - 1
  );

  const data = [...older, ...latest];
  const now = Date.now();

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
      closeTime !== openTime + interval.duration - 1 ||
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
      openTime - data[i - 1][0] !== interval.duration
    ) {
      throw new Error("Missing or unordered candle intervals.");
    }
  }

  const completed = data.filter((candle) => candle[6] < now);

  if (completed.length < WINDOW_SIZE + CHECK_CANDLES - 1) {
    throw new Error("Not enough completed history.");
  }

  const latestClose = completed[completed.length - 1][6];

  if (now - latestClose > 2 * interval.duration) {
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

function printExample(example, interval) {
  const { candle, sweep } = example;
  const pointTimes = sweep.area.points
    .map((point) => Date.parse(point.openTime))
    .sort((a, b) => a - b);

  const sweepTime = Date.parse(candle.openTime);

  const oldestAge = Math.round(
    (sweepTime - pointTimes[0]) / interval.duration
  );

  const newestAge = Math.round(
    (sweepTime - pointTimes[pointTimes.length - 1]) /
      interval.duration
  );

  console.log("  Sweep candle:", candle.openTime);
  console.log("  Direction:", sweep.direction);
  console.log("  Area type:", sweep.area.type);
  console.log(
    "  Area range:",
    sweep.area.min,
    "to",
    sweep.area.max
  );
  console.log(
    "  Strength:",
    sweep.area.strength,
    `(${sweep.area.pointCount} points)`
  );
  console.log(
    "  Point ages at sweep:",
    `${newestAge} to ${oldestAge} candles`
  );
  console.log(
    "  Candle high / low / close:",
    candle.high,
    "/",
    candle.low,
    "/",
    candle.close
  );
}

async function checkInterval(market, interval) {
  const candles = await loadCandles(market, interval);
  const start = candles.length - CHECK_CANDLES;
  const examples = [];
  let candlesWithSweeps = 0;
  let totalSweeps = 0;

  for (let i = start; i < candles.length; i++) {
    const window = candles.slice(
      i + 1 - WINDOW_SIZE,
      i + 1
    );

    if (window.length !== WINDOW_SIZE) {
      throw new Error("Incomplete rolling window.");
    }

    const result = analyzeAt(window, window.length - 1);

    if (result.sweeps.length > 0) {
      candlesWithSweeps++;
    }

    for (const sweep of result.sweeps) {
      totalSweeps++;

      examples.push({
        candle: window[window.length - 1],
        sweep,
      });
    }
  }

  console.log(`\n${market.name} — ${interval.name}`);
  console.log("Period start:", candles[start].openTime);
  console.log(
    "Period end:",
    candles[candles.length - 1].closeTime
  );
  console.log("Candles checked:", CHECK_CANDLES);
  console.log("Candles with sweeps:", candlesWithSweeps);
  console.log("Total area sweeps:", totalSweeps);

  const recent = examples.slice(-MAX_EXAMPLES).reverse();

  if (recent.length === 0) {
    console.log("No sweep examples in this period.");
    return;
  }

  console.log("Recent examples:");

  recent.forEach((example, index) => {
    console.log(`\n Example ${index + 1}:`);
    printExample(example, interval);
  });
}

async function main() {
  for (const market of markets) {
    for (const interval of intervals) {
      try {
        await checkInterval(market, interval);
      } catch (error) {
        console.log(
          `\n${market.name} — ${interval.name}:`,
          "Diagnostic unavailable:",
          error.message
        );
      }
    }
  }
}

main();