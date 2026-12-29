import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "../../../lib/supabase-server";

export const dynamic = "force-dynamic";

async function check(url) {
  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    let restrictionMentioned = false;

    if (!response.ok) {
      const text = await response.text();

      restrictionMentioned =
        /restricted location|restricted country|restricted region/i.test(text);
    }

    return {
      status: response.status,
      ok: response.ok,
      restrictionMentioned,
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

  const [spot, futures] = await Promise.all([
    check(
      "https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1m&limit=1"
    ),
    check(
      "https://fapi.binance.com/fapi/v1/klines?symbol=PAXGUSDT&interval=1m&limit=1"
    ),
  ]);

  return NextResponse.json(
    { spot, futures },
    { headers: { "Cache-Control": "no-store" } }
  );
}