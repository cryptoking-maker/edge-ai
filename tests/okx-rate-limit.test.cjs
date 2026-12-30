const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs
  .readFileSync("app/api/market-data/route.js", "utf8")
  .replace(/^import .*;$/gm, "")
  .replace("export async function GET", "async function GET");

const duration = 60000;
const currentOpen = 1800000000000;
const now = currentOpen + 30000;

class TestDate extends Date {
  static now() {
    return now;
  }
}

function candle(openTime, confirmed) {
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

const rows = Array.from({ length: 1200 }, (_, index) =>
  candle(
    currentOpen - index * duration,
    index === 0 ? "0" : "1"
  )
);

let mode = "";
let calls = 0;
let delays = [];

const context = {
  URL,
  Date: TestDate,
  AbortSignal,

  // Record the delay without making the test actually wait.
  setTimeout(callback, delay) {
    delays.push(delay);
    callback();
  },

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
        data: { user: { id: "test" } },
        error: null,
      }),
    },
  }),

  fetch: async (url) => {
    calls += 1;

    if (
      mode === "always-429" ||
      (mode === "once-429" && calls === 1) ||
      (mode === "long-retry" && calls === 1)
    ) {
      return {
        ok: false,
        status: 429,
        headers: {
          get(name) {
            if (name !== "retry-after") return null;
            return mode === "long-retry" ? "10" : null;
          },
        },
      };
    }

    const after = new URL(url).searchParams.get("after");
    const eligible =
      after === null
        ? rows
        : rows.filter((row) => Number(row[0]) < Number(after));

    return {
      ok: true,
      status: 200,
      json: async () => ({
        code: "0",
        data: eligible.slice(0, 100),
      }),
    };
  },
};

const get = vm.runInNewContext(source + "\nGET", context);

const request = {
  url: "http://localhost/api/market-data?market=btc&interval=1m",
};

async function run() {
  mode = "once-429";
  calls = 0;
  delays = [];

  let result = await get(request);

  assert.equal(result.status, 200);
  assert.equal(result.data.candleCount, 1000);
  assert.equal(calls, 12);
  assert.equal(delays.length, 1);
  assert.equal(delays[0], 2000);
  console.log("PASS: One 429 is retried after a delay");

  mode = "always-429";
  calls = 0;
  delays = [];

  result = await get(request);

  assert.equal(result.status, 503);
  assert.match(result.data.error, /provider is busy/i);
  assert.equal(calls, 2);
  assert.equal(delays.length, 1);
  console.log("PASS: Repeated 429 returns provider-busy message");

  mode = "long-retry";
  calls = 0;
  delays = [];

  result = await get(request);

  assert.equal(result.status, 503);
  assert.equal(calls, 1);
  assert.equal(delays.length, 0);
  console.log("PASS: Long Retry-After does not trigger an early retry");
}

run().catch((error) => {
  console.error("TEST FAILED:", error);
  process.exitCode = 1;
});