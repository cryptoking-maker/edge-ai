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

function inspectExample(window, sweep) {
  const area = sweep.area;
  const sweepCandle = window[window.length - 1];

  // Start after every point in this particular group
  // had been confirmed.
  const confirmedAt = Math.max(
    ...area.points.map((point) => Date.parse(point.confirmedAt))
  );

  const priorCandles = window.slice(0, -1).filter(
    (candle) => Date.parse(candle.openTime) > confirmedAt
  );

  let closesThrough = 0;
  let earlierSweeps = 0;

  for (const candle of priorCandles) {
    const high = Number(candle.high);
    const low = Number(candle.low);
    const close = Number(candle.close);

    if (area.type === "low") {
      if (close < area.min) {
        closesThrough++;
      }

      if (low < area.min && close > area.max) {
        earlierSweeps++;
      }
    } else {
      if (close > area.max) {
        closesThrough++;
      }

      if (high > area.max && close < area.min) {
        earlierSweeps++;
      }
    }
  }

  console.log("  Sweep candle:", sweepCandle.openTime);
  console.log("  Direction:", sweep.direction);
  console.log("  Area:", area.type, area.min, "to", area.max);
  console.log(
    "  Strength:",
    area.strength,
    `(${area.pointCount} points)`
  );
  console.log(
    "  Last point confirmed:",
    new Date(confirmedAt).toISOString()
  );
  console.log("  Prior candles checked:", priorCandles.length);
  console.log("  Prior closes through area:", closesThrough);
  console.log(
    "  Prior sweeps of these fixed boundaries:",
    earlierSweeps
  );
}

async function checkInterval(market, interval) {
  const candles = await loadCandles(market, interval);
  const start = candles.length - CHECK_CANDLES;
  const examples = [];

  for (let i = start; i < candles.length; i++) {
    const window = candles.slice(
      i + 1 - WINDOW_SIZE,
      i + 1
    );

    if (window.length !== WINDOW_SIZE) {
      throw new Error("Incomplete rolling window.");
    }

    const result = analyzeAt(window, window.length - 1);

    for (const sweep of result.sweeps) {
      examples.push({ window, sweep });
    }
  }

  console.log(`\n${market.name} — ${interval.name}`);
  console.log("Period start:", candles[start].openTime);
  console.log(
    "Period end:",
    candles[candles.length - 1].closeTime
  );

  const recent = examples.slice(-MAX_EXAMPLES).reverse();

  if (recent.length === 0) {
    console.log("No sweep examples in this period.");
    return;
  }

  recent.forEach((example, index) => {
    console.log(`\n Example ${index + 1}:`);
    inspectExample(example.window, example.sweep);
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