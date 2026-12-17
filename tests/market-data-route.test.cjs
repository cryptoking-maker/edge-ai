const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs
  .readFileSync("app/api/market-data/route.js", "utf8")
  .replace(/^import .*;$/gm, "")
  .replace("export async function GET", "async function GET");

const duration = 60000;
const currentOpen = 1800000000000;
const fixedNow = currentOpen + 30000;

class TestDate extends Date {
  static now() {
    return fixedNow;
  }
}

function candle(openTime) {
  return [
    openTime,
    "100",
    "110",
    "90",
    "105",
    "12",
    openTime + duration - 1,
  ];
}

function latestBatch() {
  return Array.from({ length: 1000 }, (_, i) =>
    candle(currentOpen - (999 - i) * duration)
  );
}

let mode = "normal";
let signedIn = true;
let calls = [];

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
    const endTime = parsed.searchParams.get("endTime");

    calls.push({
      limit: parsed.searchParams.get("limit"),
      endTime,
    });

    if (mode === "binance-error") {
      return { ok: false, status: 503 };
    }

    if (endTime !== null) {
      if (mode === "older-error") {
        return { ok: false, status: 503 };
      }

      if (mode === "older-empty") {
        return {
          ok: true,
          json: async () => [],
        };
      }

      return {
        ok: true,
        json: async () => [
          candle(currentOpen - 1000 * duration),
        ],
      };
    }

    const batch = latestBatch();

    if (mode === "invalid") {
      batch[50][2] = "not-a-price";
    }

    if (mode === "gap") {
      batch[50] = candle(batch[50][0] - duration);
    }

    if (mode === "stale") {
      for (const item of batch) {
        item[0] -= 5 * duration;
        item[6] -= 5 * duration;
      }
    }

    return {
      ok: true,
      json: async () => batch,
    };
  },
};

const get = vm.runInNewContext(source + "\nGET", context);

const request = {
  url: "http://localhost/api/market-data?market=btc&interval=1m",
};

async function run() {
  let result = await get(request);

  assert.equal(result.status, 200);
  assert.equal(result.data.candleCount, 1000);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].limit, "1000");
  assert.equal(calls[1].limit, "1");
  assert.equal(
    Number(calls[1].endTime),
    currentOpen - 999 * duration - 1
  );

  const first = result.data.candles[0];
  const last = result.data.candles[999];

  assert.equal(
    Date.parse(first.openTime),
    currentOpen - 1000 * duration
  );
  assert.equal(
    Date.parse(last.openTime),
    currentOpen - duration
  );

  console.log("PASS: Older candle fetched and forming candle excluded");

  mode = "invalid";
  calls = [];
  result = await get(request);
  assert.equal(result.status, 502);
  console.log("PASS: Invalid candle rejected");

  mode = "gap";
  calls = [];
  result = await get(request);
  assert.equal(result.status, 502);
  assert.match(result.data.error, /missing or unordered/);
  console.log("PASS: Gap or unordered candle rejected");

  mode = "stale";
  calls = [];
  result = await get(request);
  assert.equal(result.status, 502);
  assert.match(result.data.error, /stale/);
  console.log("PASS: Stale data rejected");

  mode = "older-empty";
  calls = [];
  result = await get(request);
  assert.equal(result.status, 502);
  assert.match(result.data.error, /not enough/i);
  console.log("PASS: Insufficient older candles rejected");

  mode = "older-error";
  calls = [];
  result = await get(request);
  assert.equal(result.status, 502);
  console.log("PASS: Older-candle request failure handled");

  mode = "binance-error";
  calls = [];
  result = await get(request);
  assert.equal(result.status, 502);
  console.log("PASS: Initial Binance failure handled");

  signedIn = false;
  calls = [];
  result = await get(request);
  assert.equal(result.status, 401);
  assert.equal(calls.length, 0);
  console.log("PASS: Signed-out request rejected before fetching");
}

run().catch((error) => {
  console.error("TEST FAILED:", error);
  process.exitCode = 1;
});