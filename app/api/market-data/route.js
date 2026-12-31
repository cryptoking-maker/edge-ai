import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase-server";

const MARKETS = {
  btc: {
    name: "BTC/USDT Spot",
    instrument: "BTC-USDT",
  },
  eth: {
    name: "ETH/USDT Spot",
    instrument: "ETH-USDT",
  },
  xau: {
    name: "XAU/USDT Perpetual",
    instrument: "XAU-USDT-SWAP",
  },
};

const INTERVALS = {
  "1m": { duration: 60 * 1000, bar: "1m" },
  "5m": { duration: 5 * 60 * 1000, bar: "5m" },
  "15m": { duration: 15 * 60 * 1000, bar: "15m" },
  "1h": { duration: 60 * 60 * 1000, bar: "1H" },
  "4h": { duration: 4 * 60 * 60 * 1000, bar: "4H" },
  "1d": { duration: 24 * 60 * 60 * 1000, bar: "1Dutc" },
};

const CANDLE_COUNT = 1000;
const PAGE_LIMIT = 100;
const MAX_PAGES = 12;

// At most one rate-limit retry for the entire API request.
const DEFAULT_RETRY_DELAY_MS = 2000;
const MAX_RETRY_DELAY_MS = 3000;

class ProviderBusyError extends Error {
  constructor() {
    super("Market-data provider is busy.");
    this.name = "ProviderBusyError";
  }
}

function respond(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

function retryDelay(response) {
  const value = response.headers?.get("retry-after");

  if (!value) return DEFAULT_RETRY_DELAY_MS;

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.max(DEFAULT_RETRY_DELAY_MS, seconds * 1000);
  }

  const date = Date.parse(value);

  if (Number.isFinite(date)) {
    return Math.max(DEFAULT_RETRY_DELAY_MS, date - Date.now());
  }

  // Don't guess when the provider sent an unreadable retry instruction.
  return Infinity;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseCandle(row, duration) {
  if (!Array.isArray(row) || row.length < 9) {
    throw new Error("Invalid candle format.");
  }

  const [timestamp, open, high, low, close, volume] = row;
  const confirmation = row[8];

  if (
    typeof timestamp !== "string" ||
    !/^\d+$/.test(timestamp) ||
    (confirmation !== "0" && confirmation !== "1")
  ) {
    throw new Error("Invalid candle timestamp or confirmation.");
  }

  const openTime = Number(timestamp);

  if (
    !Number.isSafeInteger(openTime) ||
    openTime < 0 ||
    openTime % duration !== 0
  ) {
    throw new Error("Invalid candle alignment.");
  }

  const values = [open, high, low, close, volume];

  if (
    values.some(
      (value) =>
        typeof value !== "string" ||
        value.trim() === "" ||
        !Number.isFinite(Number(value))
    )
  ) {
    throw new Error("Invalid candle values.");
  }

  const [o, h, l, c, v] = values.map(Number);

  if (
    o <= 0 ||
    h <= 0 ||
    l <= 0 ||
    c <= 0 ||
    v < 0 ||
    h < l ||
    h < o ||
    h < c ||
    l > o ||
    l > c
  ) {
    throw new Error("Invalid OHLCV values.");
  }

  return {
    openTime,
    closeTime: openTime + duration - 1,
    open,
    high,
    low,
    close,
    volume,
    confirmed: confirmation === "1",
  };
}

async function fetchPage(market, bar, after, retryState) {
  const url = new URL(
    "https://www.okx.com/api/v5/market/history-candles"
  );

  url.searchParams.set("instId", market.instrument);
  url.searchParams.set("bar", bar);
  url.searchParams.set("limit", String(PAGE_LIMIT));

  if (after !== undefined) {
    url.searchParams.set("after", String(after));
  }

  async function requestPage() {
    return fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  }

  let response = await requestPage();

  if (response.status === 429) {
    const delay = retryDelay(response);

    console.error("OKX market-data HTTP error:", response.status);

    if (retryState.used || delay > MAX_RETRY_DELAY_MS) {
      throw new ProviderBusyError();
    }

    retryState.used = true;
    await sleep(delay);
    response = await requestPage();

    if (response.status === 429) {
      console.error("OKX rate limit continued after retry.");
      throw new ProviderBusyError();
    }
  }

  if (!response.ok) {
    console.error("OKX market-data HTTP error:", response.status);
    throw new Error("OKX request failed.");
  }

  const body = await response.json();

  if (
    body?.code !== "0" ||
    !Array.isArray(body.data) ||
    body.data.length === 0
  ) {
    console.error("OKX returned an invalid market-data response.");
    throw new Error("Invalid OKX response.");
  }

  return body.data;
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

  if (marketKey === "paxg") {
    return respond(
      { error: "PAXG market data is temporarily unavailable." },
      503
    );
  }

  if (
    !marketKey ||
    !Object.prototype.hasOwnProperty.call(MARKETS, marketKey)
  ) {
    return respond(
      { error: "Choose a valid market: btc, eth, xau, or paxg." },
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
  const { duration, bar } = INTERVALS[interval];
  const now = Date.now();
  const retryState = { used: false };

  try {
    const completed = [];
    const seen = new Set();
    let after;

    for (let page = 0; page < MAX_PAGES; page++) {
      const rows = await fetchPage(market, bar, after, retryState);
      const parsed = rows.map((row) => parseCandle(row, duration));

      let oldest = Infinity;

      for (const candle of parsed) {
        if (seen.has(candle.openTime)) {
          throw new Error("Duplicate candle timestamp.");
        }

        if (after !== undefined && candle.openTime >= after) {
          throw new Error("Invalid pagination order.");
        }

        seen.add(candle.openTime);
        oldest = Math.min(oldest, candle.openTime);

        if (
          candle.confirmed &&
          candle.openTime + duration <= now
        ) {
          completed.push(candle);
        }
      }

      if (!Number.isFinite(oldest)) {
        throw new Error("Could not paginate market data.");
      }

      if (completed.length >= CANDLE_COUNT) {
        break;
      }

      after = oldest;
    }

    completed.sort((a, b) => a.openTime - b.openTime);

    const selected = completed.slice(-CANDLE_COUNT);

    if (selected.length !== CANDLE_COUNT) {
      return respond(
        { error: "Not enough completed candles are available." },
        502
      );
    }

    for (let i = 1; i < selected.length; i++) {
      if (
        selected[i].openTime - selected[i - 1].openTime !==
        duration
      ) {
        return respond(
          { error: "Market data contains missing intervals." },
          502
        );
      }
    }

    const latest = selected[selected.length - 1];

    // Check freshness after fetching, including any retry delay.
    const fetchedAt = Date.now();

    if (fetchedAt - latest.closeTime > 2 * duration) {
      return respond(
        { error: "Market data appears to be stale." },
        502
      );
    }

    const candles = selected.map((candle) => ({
      openTime: new Date(candle.openTime).toISOString(),
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      closeTime: new Date(candle.closeTime).toISOString(),
    }));

    return respond({
      exchange: "OKX",
      market: market.name,
      interval,
      fetchedAt: new Date(fetchedAt).toISOString(),
      candleCount: candles.length,
      candles,
    });
  } catch (fetchError) {
    if (fetchError instanceof ProviderBusyError) {
      return respond(
        {
          error:
            "The market-data provider is busy. Please wait before trying again.",
        },
        503
      );
    }

    console.error("Market-data request failed:", fetchError);

    return respond(
      { error: "Could not fetch valid market data. Please try again later." },
      502
    );
  }
}