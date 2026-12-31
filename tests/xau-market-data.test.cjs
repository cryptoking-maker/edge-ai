const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs
  .readFileSync("app/api/market-data/route.js", "utf8")
  .replace(/^import .*;$/gm, "")
  .replace("export async function GET", "async function GET");

const now = 1800000000000;
let calls = [];

class TestDate extends Date {
  static now() {
    return now;
  }
}

const context = {
  URL,
  Date: TestDate,
  AbortSignal,
  console: { error() {} },
  NextResponse: {
    json(data, options) {
      return { data, status: options.status };
    },
  },
  createServerSupabaseClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: { id: "test" } },
        error: null,
      }),
    },
  }),
  fetch: async (url) => {
    const parsed = new URL(url);
    const bar = parsed.searchParams.get("bar");
    const after = parsed.searchParams.get("after");

    calls.push({
      instrument: parsed.searchParams.get("instId"),
      bar,
      after,
    });

    const duration = bar === "1Dutc" ? 86400000 : 60000;
    const currentOpen = Math.floor(now / duration) * duration;

    // Daily data intentionally has only 631 completed candles.
    const count = bar === "1Dutc" ? 632 : 1201;

    const rows = Array.from({ length: count }, (_, i) => [
      String(currentOpen - i * duration),
      "100",
      "110",
      "90",
      "105",
      "12",
      "1200",
      "1200",
      i === 0 ? "0" : "1",
    ]);

    const eligible = after === null
      ? rows
      : rows.filter((row) => Number(row[0]) < Number(after));

    return {
      ok: true,
      json: async () => ({
        code: "0",
        data: eligible.slice(0, 100),
      }),
    };
  },
};

const get = vm.runInNewContext(source + "\nGET", context);

function request(interval) {
  return {
    url: `http://localhost/api/market-data?market=xau&interval=${interval}`,
  };
}

async function run() {
  let result = await get(request("1m"));

  assert.equal(result.status, 200);
  assert.equal(result.data.exchange, "OKX");
  assert.equal(result.data.market, "XAU/USDT Perpetual");
  assert.equal(result.data.interval, "1m");
  assert.equal(result.data.candleCount, 1000);
  assert.equal(result.data.candles.length, 1000);
  assert.ok(calls.every((call) => call.instrument === "XAU-USDT-SWAP"));
  assert.ok(calls.every((call) => call.bar === "1m"));

  console.log("PASS: XAU uses the correct swap and returns 1,000 candles");

  calls = [];
  result = await get(request("1d"));

  assert.equal(result.status, 502);
  assert.ok(!result.data.candles);
  assert.ok(calls.every((call) => call.instrument === "XAU-USDT-SWAP"));
  assert.ok(calls.every((call) => call.bar === "1Dutc"));

  console.log("PASS: Short XAU daily history is rejected without candles");
}

run().catch((error) => {
  console.error("TEST FAILED:", error);
  process.exitCode = 1;
});
