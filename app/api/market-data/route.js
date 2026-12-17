import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase-server";

const MARKETS = {
  btc: {
    name: "BTC/USDT Spot",
    symbol: "BTCUSDT",
    url: "https://api.binance.com/api/v3/klines",
  },
  eth: {
    name: "ETH/USDT Spot",
    symbol: "ETHUSDT",
    url: "https://api.binance.com/api/v3/klines",
  },
  paxg: {
    name: "PAXG/USDT Perpetual",
    symbol: "PAXGUSDT",
    url: "https://fapi.binance.com/fapi/v1/klines",
  },
};

const INTERVALS = {
  "1m": 60 * 1000,
  "5m": 5 * 60 * 1000,
  "15m": 15 * 60 * 1000,
  "1h": 60 * 60 * 1000,
  "4h": 4 * 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
};

const CANDLE_COUNT = 1000;

function respond(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function validCandle(candle, duration) {
  if (!Array.isArray(candle) || candle.length < 7) {
    return false;
  }

  const openTime = candle[0];
  const closeTime = candle[6];

  if (
    !Number.isSafeInteger(openTime) ||
    !Number.isSafeInteger(closeTime) ||
    openTime < 0 ||
    closeTime !== openTime + duration - 1
  ) {
    return false;
  }

  const values = candle.slice(1, 6);

  if (
    values.some(
      (value) =>
        typeof value !== "string" ||
        value.trim() === "" ||
        !Number.isFinite(Number(value))
    )
  ) {
    return false;
  }

  const [open, high, low, close, volume] = values.map(Number);

  return (
    open > 0 &&
    high > 0 &&
    low > 0 &&
    close > 0 &&
    volume >= 0 &&
    high >= low &&
    high >= open &&
    high >= close &&
    low <= open &&
    low <= close
  );
}

async function fetchCandles(market, interval, limit, endTime) {
  const url = new URL(market.url);

  url.searchParams.set("symbol", market.symbol);
  url.searchParams.set("interval", interval);
  url.searchParams.set("limit", String(limit));

  if (endTime !== undefined) {
    url.searchParams.set("endTime", String(endTime));
  }

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    console.error("Binance market-data error:", response.status);
    throw new Error("Binance request failed");
  }

  return response.json();
}

export async function GET(request) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return respond({ error: "Please log in first." }, 401);
  }

  const { searchParams } = new URL(request.url);
  const marketKey = searchParams.get("market");
  const interval = searchParams.get("interval");

  if (
    !marketKey ||
    !Object.prototype.hasOwnProperty.call(MARKETS, marketKey)
  ) {
    return respond(
      { error: "Choose a valid market: btc, eth, or paxg." },
      400
    );
  }

  if (
    !interval ||
    !Object.prototype.hasOwnProperty.call(INTERVALS, interval)
  ) {
    return respond(
      {
        error:
          "Choose a valid interval: 1m, 5m, 15m, 1h, 4h, or 1d.",
      },
      400
    );
  }

  const market = MARKETS[marketKey];
  const duration = INTERVALS[interval];

  try {
    const latest = await fetchCandles(
      market,
      interval,
      CANDLE_COUNT
    );

    if (
      !Array.isArray(latest) ||
      latest.length === 0 ||
      latest.some((candle) => !validCandle(candle, duration))
    ) {
      return respond(
        { error: "Market data contains invalid candles." },
        502
      );
    }

    const now = Date.now();

    let completed = latest.filter((candle) => candle[6] < now);

    // Fetch older candles if the latest batch includes a forming candle.
    if (completed.length < CANDLE_COUNT) {
      const needed = CANDLE_COUNT - completed.length;
      const oldestOpenTime = latest[0][0];

      if (oldestOpenTime > 0) {
        const older = await fetchCandles(
          market,
          interval,
          needed,
          oldestOpenTime - 1
        );

        if (
          !Array.isArray(older) ||
          older.some((candle) => !validCandle(candle, duration))
        ) {
          return respond(
            { error: "Older market data contains invalid candles." },
            502
          );
        }

        completed = [
          ...older.filter((candle) => candle[6] < now),
          ...completed,
        ];
      }
    }

    completed = completed.slice(-CANDLE_COUNT);

    if (completed.length !== CANDLE_COUNT) {
      return respond(
        { error: "Not enough completed candles are available." },
        502
      );
    }

    for (let i = 1; i < completed.length; i++) {
      if (completed[i][0] - completed[i - 1][0] !== duration) {
        return respond(
          {
            error:
              "Market data contains missing or unordered intervals.",
          },
          502
        );
      }
    }

    const latestCloseTime = completed[completed.length - 1][6];

    if (now - latestCloseTime > 2 * duration) {
      return respond(
        { error: "Market data appears to be stale." },
        502
      );
    }

    const candles = completed.map((candle) => ({
      openTime: new Date(candle[0]).toISOString(),
      open: candle[1],
      high: candle[2],
      low: candle[3],
      close: candle[4],
      volume: candle[5],
      closeTime: new Date(candle[6]).toISOString(),
    }));

    return respond({
      exchange: "Binance",
      market: market.name,
      interval,
      fetchedAt: new Date(now).toISOString(),
      candleCount: candles.length,
      candles,
    });
  } catch (fetchError) {
    console.error("Market-data request failed:", fetchError);

    return respond(
      { error: "Could not fetch market data. Please try again later." },
      502
    );
  }
}