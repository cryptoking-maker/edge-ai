import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase-server";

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

  async function checkMarket(instrument) {
    try {
      const url = new URL(
        "https://www.okx.com/api/v5/market/candles"
      );

      url.searchParams.set("instId", instrument);
      url.searchParams.set("bar", "1m");
      url.searchParams.set("limit", "5");

      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });

      const data = await response.json();

      return {
        httpStatus: response.status,
        okxCode: data.code ?? null,
        candlesReturned: Array.isArray(data.data)
          ? data.data.length
          : 0,
      };
    } catch {
      return { error: "Request failed or timed out." };
    }
  }

  const [btc, eth] = await Promise.all([
    checkMarket("BTC-USDT"),
    checkMarket("ETH-USDT"),
  ]);

  return NextResponse.json(
    { btc, eth },
    { headers: { "Cache-Control": "no-store" } }
  );
}