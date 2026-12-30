import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase-server";

export const dynamic = "force-dynamic";

async function check(symbol) {
  try {
    const url = new URL("https://api.bybit.com/v5/market/kline");
    url.searchParams.set("category", "spot");
    url.searchParams.set("symbol", symbol);
    url.searchParams.set("interval", "1");
    url.searchParams.set("limit", "1000");

    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return { httpStatus: response.status };
    }

    const data = await response.json();
    const candles = data.result?.list;

    if (data.retCode !== 0 || !Array.isArray(candles)) {
      return {
        httpStatus: response.status,
        providerCode: data.retCode,
        error: "No candle list returned",
      };
    }

    const now = Date.now();
    const completed = candles
      .map((candle) => Number(candle[0]))
      .filter((time) => Number.isSafeInteger(time) && time + 60000 <= now)
      .sort((a, b) => a - b);

    let gaps = 0;
    for (let i = 1; i < completed.length; i++) {
      if (completed[i] - completed[i - 1] !== 60000) gaps++;
    }

    return {
      httpStatus: response.status,
      providerCode: data.retCode,
      candlesReturned: candles.length,
      completedCandles: completed.length,
      gaps,
    };
  } catch {
    return { error: "Request failed or timed out" };
  }
}

export async function GET() {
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

  const [btc, eth] = await Promise.all([
    check("BTCUSDT"),
    check("ETHUSDT"),
  ]);

  return NextResponse.json(
    { btc, eth },
    { headers: { "Cache-Control": "no-store" } }
  );
}