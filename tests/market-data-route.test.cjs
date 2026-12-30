const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs
  .readFileSync("app/api/market-data/route.js", "utf8")
  .replace(/^import .*;$/gm, "")
  .replace("export async function GET", "async function GET");

const duration = 60 * 1000;
const currentOpen = 1800000000000;
const fixedNow = currentOpen + 30000;

class TestDate extends Date {
  static now() {
    return fixedNow;
  }
}

function candle(openTime, confirmed = "1") {
  return [
    String(openTime),
    "100",
    "110",
    "90",
    "105",
    "12",
    "1200",
    "1200",
    confirmed,
  ];
}

let mode = "normal";
let signedIn = true;
let calls = [];

function makeRows() {
  const shift = mode === "stale" ? 5 : 0;

  const rows = Array.from({ length: 1200 }, (_, i) => {
    const openTime = currentOpen - (i + shift) * duration;
    return candle(openTime, i === 0 && shift === 0 ? "0" : "1");
  });

  if (mode === "invalid") {
    rows[50][2] = "not-a-price";
  }

  if (mode === "gap") {
    rows.splice(50, 1);
  }

  if (mode === "duplicate") {
    rows[50] = [...rows[49]];
  }

  if (mode === "misaligned") {
    rows[50][0] = String(Number(rows[50][0]) + 1);
  }

  if (mode === "short") {
    return rows.slice(0, 500);
  }

  return rows;
}

const context = {
  URL,
  Date: TestDate,
  AbortSignal,

  console: {
    error() {},
  },

  NextResponse: {
    json(data, options) {
      return { data, status: options.status };
    },
  },

  createServerSupabaseClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: signedIn ? { id: "test" } : null },
        error: null,
      }),
    },
  }),

  fetch: async (url) => {
    const parsed = new URL(url);
    const after = parsed.searchParams.get("after");

    calls.push({
      url: parsed.origin + parsed.pathname,
      instrument: parsed.searchParams.get("instId"),
      bar: parsed.searchParams.get("bar"),
      limit: parsed.searchParams.get("limit"),
      after,
    });

    if (mode === "http-error") {
      return { ok: false, status: 503 };
    }

    if (mode === "later-error" && after !== null) {
      return { ok: false, status: 503 };
    }

    if (mode === "api-error") {
      return {
        ok: true,
        json: async () => ({ code: "50000", data: [] }),
      };
    }

    const rows = makeRows();
    const eligible =
      after === null
        ? rows
        : rows.filter((row) => Number(row[0]) < Number(after));

    const page = eligible.slice(0, 100);

    if (mode === "repeat-page" && after !== null) {
      return {
        ok: true,
        json: async () => ({
          code: "0",
          data: rows.slice(0, 100),
        }),
      };
    }

    return {
      ok: true,
      json: async () => ({
        code: "0",
        data: page,
      }),
    };
  },
};

const get = vm.runInNewContext(source + "\nGET", context);

function request(market = "btc", interval = "1m") {
  return {
    url:
      "http://localhost/api/market-data?" +
      new URLSearchParams({ market, interval }),
  };
}

async function run() {
  let result = await get(request());

  assert.equal(result.status, 200);
  assert.equal(result.data.exchange, "OKX");
  assert.equal(result.data.market, "BTC/USDT Spot");
  assert.equal(result.data.interval, "1m");
  assert.equal(result.data.candleCount, 1000);
  assert.equal(result.data.candles.length, 1000);
  assert.equal(calls.length, 11);

  assert.equal(
    calls[0].url,
    "https://www.okx.com/api/v5/market/history-candles"
  );
  assert.equal(calls[0].instrument, "BTC-USDT");
  assert.equal(calls[0].bar, "1m");
  assert.equal(calls[0].limit, "100");
  assert.equal(
    Number(calls[1].after),
    currentOpen - 99 * duration
  );

  assert.equal(
    Date.parse(result.data.candles[0].openTime),
    currentOpen - 1000 * duration
  );
  assert.equal(
    Date.parse(result.data.candles[999].openTime),
    currentOpen - duration
  );
  assert.equal(
    Date.parse(result.data.candles[999].closeTime),
    currentOpen - 1
  );

  console.log(
    "PASS: OKX pagination returns 1,000 completed candles"
  );

  calls = [];
  result = await get(request("eth"));
  assert.equal(result.status, 200);
  assert.equal(result.data.market, "ETH/USDT Spot");
  assert.equal(calls[0].instrument, "ETH-USDT");
  console.log("PASS: ETH requests the correct instrument");

  for (const testMode of [
    "invalid",
    "gap",
    "duplicate",
    "misaligned",
    "stale",
    "short",
    "http-error",
    "later-error",
    "api-error",
    "repeat-page",
  ]) {
    mode = testMode;
    calls = [];
    result = await get(request());
    assert.equal(
      result.status,
      502,
      `${testMode} should be rejected`
    );
    console.log(`PASS: ${testMode} data rejected`);
  }

  mode = "normal";
  calls = [];
  result = await get(request("paxg"));
  assert.equal(result.status, 503);
  assert.equal(calls.length, 0);
  console.log("PASS: PAXG unavailable without upstream request");

  calls = [];
  result = await get(request("invalid"));
  assert.equal(result.status, 400);
  assert.equal(calls.length, 0);
  console.log("PASS: Invalid market rejected");

  calls = [];
  result = await get(request("btc", "invalid"));
  assert.equal(result.status, 400);
  assert.equal(calls.length, 0);
  console.log("PASS: Invalid interval rejected");

  signedIn = false;
  calls = [];
  result = await get(request());
  assert.equal(result.status, 401);
  assert.equal(calls.length, 0);
  console.log("PASS: Signed-out request rejected before fetching");
}

run().catch((error) => {
  console.error("TEST FAILED:", error);
  process.exitCode = 1;
});