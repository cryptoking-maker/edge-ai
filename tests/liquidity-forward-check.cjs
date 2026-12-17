const { findTurningPoints } = require("../lib/turning-points.cjs");
const { calculateAtr } = require("../lib/atr.cjs");
const { groupPriceAreas } = require("../lib/price-areas.cjs");
const { selectReactionLevels } = require("../lib/reaction-levels.cjs");

const markets = [
  {
    name: "BTC/USDT Spot",
    symbol: "BTCUSDT",
    url: "https://api.binance.com/api/v3/klines",
  },
  {
    name: "ETH/USDT Spot",
    symbol: "ETHUSDT",
    url: "https://api.binance.com/api/v3/klines",
  },
  {
    name: "PAXG/USDT Perpetual",
    symbol: "PAXGUSDT",
    url: "https://fapi.binance.com/fapi/v1/klines",
  },
];

const duration = 5 * 60 * 1000;
const offsets = [200, 160, 120, 80, 40];

async function fetchBatch(market, endTime) {
  const url = new URL(market.url);
  url.searchParams.set("symbol", market.symbol);
  url.searchParams.set("interval", "5m");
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

  const rows = await response.json();

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Empty or invalid response.");
  }

  return rows;
}

function validateAndConvert(rows) {
  const candles = rows.map((row, index) => {
    if (
      !Array.isArray(row) ||
      row.length < 7 ||
      !Number.isSafeInteger(row[0]) ||
      !Number.isSafeInteger(row[6]) ||
      row[6] !== row[0] + duration - 1
    ) {
      throw new Error("Invalid candle time.");
    }

    if (index > 0 && row[0] - rows[index - 1][0] !== duration) {
      throw new Error("Missing or unordered candles.");
    }

    const [open, high, low, close, volume] = row.slice(1, 6).map(Number);

    if (
      ![open, high, low, close, volume].every(Number.isFinite) ||
      low <= 0 ||
      high < low ||
      open < low ||
      open > high ||
      close < low ||
      close > high ||
      volume < 0
    ) {
      throw new Error("Invalid candle prices.");
    }

    return {
      openTime: new Date(row[0]).toISOString(),
      closeTime: new Date(row[6]).toISOString(),
      high,
      low,
      close,
    };
  });

  return candles;
}

async function checkMarket(market) {
  const latest = await fetchBatch(market);
  const older = await fetchBatch(market, latest[0][0] - 1);
  const now = Date.now();

  const completedRows = [...older, ...latest].filter(
    (row) => Array.isArray(row) && row[6] < now
  );

  const candles = validateAndConvert(completedRows);

  if (candles.length < 1200) {
    throw new Error("Not enough completed candles.");
  }

  const totals = {
    selected: 0,
    missing: 0,
    touched: 0,
    closedThrough: 0,
  };

  console.log(`\n${market.name}`);

  for (const offset of offsets) {
    const snapshotIndex = candles.length - 1 - offset;
    const window = candles.slice(snapshotIndex - 999, snapshotIndex + 1);
    const future = candles.slice(snapshotIndex + 1, snapshotIndex + 21);

    if (window.length !== 1000 || future.length !== 20) {
      throw new Error("Incomplete snapshot or forward window.");
    }

    const atr = calculateAtr(window);
    const points = findTurningPoints(window);
    const areas = groupPriceAreas(points, atr);
    const reference = window[window.length - 1].close;

    const selected = selectReactionLevels(
      window,
      areas,
      atr,
      reference
    );

    console.log(`  Snapshot closed: ${window[999].closeTime}`);

    for (const side of ["above", "below"]) {
      const level = selected[side];

      if (!level) {
        totals.missing++;
        console.log(`    ${side}: no eligible level`);
        continue;
      }

      totals.selected++;

      const touched = future.some(
        (candle) => candle.high >= level.min && candle.low <= level.max
      );

      const closedThrough = future.some((candle) =>
        side === "above"
          ? candle.close > level.max
          : candle.close < level.min
      );

      if (touched) totals.touched++;
      if (closedThrough) totals.closedThrough++;

      console.log(
        `    ${side}: ${level.min.toFixed(2)}–${level.max.toFixed(2)}` +
        ` | ${level.rating}` +
        ` | touched: ${touched ? "yes" : "no"}` +
        ` | close through: ${closedThrough ? "yes" : "no"}`
      );
    }
  }

  console.log(
    `  Total: ${totals.selected} selected, ${totals.missing} missing, ` +
    `${totals.touched} touched, ${totals.closedThrough} closed through`
  );
}

async function main() {
  console.log("5m snapshots; following 20 completed candles per snapshot.");

  for (const market of markets) {
    try {
      await checkMarket(market);
    } catch (error) {
      console.log(`\n${market.name}: UNAVAILABLE — ${error.message}`);
    }
  }
}

main();
