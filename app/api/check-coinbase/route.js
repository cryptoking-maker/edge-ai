import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase-server";

export const dynamic = "force-dynamic";

async function check(product) {
  try {
    const end = Math.floor(Date.now() / 1000);
    const start = end - 60 * 10;

    const url = new URL(
      `https://api.coinbase.com/api/v3/brokerage/market/products/${product}/candles`
    );

    url.searchParams.set("start", String(start));
    url.searchParams.set("end", String(end));
    url.searchParams.set("granularity", "ONE_MINUTE");

    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return { httpStatus: response.status };
    }

    const data = await response.json();

    return {
      httpStatus: response.status,
      candlesReturned: Array.isArray(data.candles)
        ? data.candles.length
        : null,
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
    check("BTC-USD"),
    check("ETH-USD"),
  ]);

  return NextResponse.json(
    { btc, eth },
    { headers: { "Cache-Control": "no-store" } }
  );
}