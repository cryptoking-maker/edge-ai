const { findTurningPoints } = require("../lib/turning-points.cjs");
const { groupPriceAreas } = require("../lib/price-areas.cjs");
const { countAreaReactions } = require("../lib/area-reactions.cjs");

const cutoff = Date.parse("2026-12-14T13:35:00Z");

const markets = [
  {
    name: "BTC",
    url: "https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=5m&limit=1000",
  },
  {
    name: "ETH",
    url: "https://api.binance.com/api/v3/klines?symbol=ETHUSDT&interval=5m&limit=1000",
  },
  {
    name: "PAXG perpetual",
    url: "https://fapi.binance.com/fapi/v1/klines?symbol=PAXGUSDT&interval=5m&limit=1000",
  },
];

function calculateAtr(candles) {
  const ranges = [];

  for (let i = candles.length - 14; i < candles.length; i++) {
    const current = candles[i];
    const previous = candles[i - 1];

    ranges.push(
      Math.max(
        current.high - current.low,
        Math.abs(current.high - previous.close),
        Math.abs(current.low - previous.close)
      )
    );
  }

  return ranges.reduce((sum, value) => sum + value, 0) / ranges.length;
}

function describe(area) {
  if (!area) return "none";

  return (
    `${area.min.toFixed(2)}–${area.max.toFixed(2)}` +
    ` | ${area.rating}` +
    ` | reactions: ${area.reactions}` +
    ` | points: ${area.pointCount}` +
    ` | broken: ${area.broken ? "yes" : "no"}`
  );
}

async function checkMarket(market) {
  const response = await fetch(`${market.url}&endTime=${cutoff - 1}`);

  if (!response.ok) {
    throw new Error(`Binance returned HTTP ${response.status}`);
  }

  const rows = await response.json();

  if (!Array.isArray(rows) || rows.length !== 1000) {
    throw new Error(`Expected 1000 candles; received ${rows.length}`);
  }

  const candles = rows.map((row) => ({
    openTime: new Date(row[0]).toISOString(),
    high: Number(row[2]),
    low: Number(row[3]),
    close: Number(row[4]),
    closeTime: new Date(row[6]).toISOString(),
  }));

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] - rows[i - 1][0] !== 5 * 60 * 1000) {
      throw new Error("Candle history has a gap.");
    }
  }

  const atr = calculateAtr(candles);
  const reference = candles[candles.length - 1].close;
  const points = findTurningPoints(candles);

  const areas = groupPriceAreas(points, atr).map((area) => {
    // A turning point is confirmed after its second following candle.
    const startIndex =
      Math.max(...area.points.map((point) => point.index)) + 3;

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

  function select(type) {
    const eligible = areas
      .filter((area) => {
        if (area.type !== type || area.broken) return false;

        return type === "high"
          ? area.min > reference
          : area.max < reference;
      })
      .sort((a, b) => {
        const distanceA =
          type === "high"
            ? a.min - reference
            : reference - a.max;

        const distanceB =
          type === "high"
            ? b.min - reference
            : reference - b.max;

        return distanceA - distanceB;
      });

    return eligible.find((area) => area.rating === "powerful") ||
      eligible[0] ||
      null;
  }

  console.log(`\n${market.name}`);
  console.log(`Reference close: ${reference.toFixed(2)}`);
  console.log(`ATR: ${atr.toFixed(2)}`);
  console.log(`Above: ${describe(select("high"))}`);
  console.log(`Below: ${describe(select("low"))}`);

  if (market.name === "BTC") {
    const nearScreenshot = areas
      .filter((area) => area.type === "high")
      .sort(
        (a, b) =>
          Math.abs(a.price - 47600) -
          Math.abs(b.price - 47600)
      )[0];

    console.log(
      `Area closest to screenshot's ~47600: ${describe(nearScreenshot)}`
    );
  }
}

async function main() {
  for (const market of markets) {
    try {
      await checkMarket(market);
    } catch (error) {
      console.log(`\n${market.name}: ERROR — ${error.message}`);
    }
  }
}

main();
