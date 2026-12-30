import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase-server";

const MARKETS = {
  btc: "BTC-USDT",
  eth: "ETH-USDT",
};

const INTERVALS = {
  "1m": { bar: "1m", duration: 60_000 },
  "5m": { bar: "5m", duration: 300_000 },
  "15m": { bar: "15m", duration: 900_000 },
  "1h": { bar: "1H", duration: 3_600_000 },
  "4h": { bar: "4Hutc", duration: 14_400_000 },
  "1d": { bar: "1Dutc", duration: 86_400_000 },
};

export async function GET(request) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { error: "Please log in first." },
      { status: 401 }
    );
  }

  const params = new URL(request.url).searchParams;
  const market = params.get("market");
  const interval = params.get("interval");

  if (
    !Object.hasOwn(MARKETS, market) ||
    !Object.hasOwn(INTERVALS, interval)
  ) {
    return NextResponse.json(
      { error: "Choose a valid market and interval." },
      { status: 400 }
    );
  }

  const { bar, duration } = INTERVALS[interval];
  const now = Date.now();
  const rowsByTime = new Map();

  let after;
  let pages = 0;
  let duplicateCount = 0;
  let conflictingDuplicates = 0;

  try {
    for (let page = 0; page < 13; page += 1) {
      const url = new URL(
        "https://www.okx.com/api/v5/market/history-candles"
      );

      url.searchParams.set("instId", MARKETS[market]);
      url.searchParams.set("bar", bar);
      url.searchParams.set("limit", "100");

      if (after !== undefined) {
        url.searchParams.set("after", String(after));
      }

      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });

      if (!response.ok) {
        throw new Error(`OKX HTTP ${response.status}`);
      }

      const payload = await response.json();
      pages += 1;

      if (payload?.code !== "0" || !Array.isArray(payload.data)) {
        throw new Error("OKX returned an invalid response.");
      }

      if (payload.data.length === 0) break;

      let oldest = Infinity;

      for (const row of payload.data) {
        if (!Array.isArray(row)) continue;

        const timestamp = Number(row[0]);

        if (!Number.isSafeInteger(timestamp)) continue;

        oldest = Math.min(oldest, timestamp);

        if (row[8] !== "1" || timestamp + duration > now) {
          continue;
        }

        if (rowsByTime.has(timestamp)) {
          duplicateCount += 1;

          if (
            JSON.stringify(rowsByTime.get(timestamp)) !==
            JSON.stringify(row)
          ) {
            conflictingDuplicates += 1;
          }
        } else {
          rowsByTime.set(timestamp, row);
        }
      }

      if (rowsByTime.size >= 1000) break;
      if (!Number.isFinite(oldest) || oldest === after) break;

      after = oldest;
    }

    const rows = [...rowsByTime.entries()]
      .sort((a, b) => a[0] - b[0])
      .slice(-1000);

    let gaps = 0;
    let invalidCandles = 0;
    let misalignedCandles = 0;

    for (let i = 0; i < rows.length; i += 1) {
      const [timestamp, row] = rows[i];

      if (timestamp % duration !== 0) {
        misalignedCandles += 1;
      }

      const raw = row.slice(1, 6);
      const valuesValid =
        raw.length === 5 &&
        raw.every(
          (value) =>
            typeof value === "string" &&
            value.trim() !== "" &&
            Number.isFinite(Number(value))
        );

      if (!valuesValid) {
        invalidCandles += 1;
      } else {
        const [open, high, low, close, volume] = raw.map(Number);

        if (
          open <= 0 ||
          high <= 0 ||
          low <= 0 ||
          close <= 0 ||
          volume < 0 ||
          high < low ||
          high < open ||
          high < close ||
          low > open ||
          low > close
        ) {
          invalidCandles += 1;
        }
      }

      if (i > 0 && timestamp - rows[i - 1][0] !== duration) {
        gaps += 1;
      }
    }

    const latestOpen = rows.at(-1)?.[0];
    const latestClose =
      latestOpen === undefined ? null : latestOpen + duration;

    return NextResponse.json(
      {
        market: MARKETS[market],
        interval,
        okxBar: bar,
        pages,
        completedCandles: rows.length,
        gaps,
        invalidCandles,
        misalignedCandles,
        duplicateCount,
        conflictingDuplicates,
        latestClose:
          latestClose === null
            ? null
            : new Date(latestClose).toISOString(),
        stale:
          latestClose === null || now - latestClose > 2 * duration,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return NextResponse.json(
      {
        market: MARKETS[market],
        interval,
        pages,
        error: error.message || "History test failed.",
      },
      { status: 502 }
    );
  }
}