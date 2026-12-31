"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import analysisModule from "../../lib/analyze-timeframe.cjs";
import comparisonModule from "../../lib/compare-timeframes.cjs";
import "./signals.css";

const { analyzeTimeframe } = analysisModule;
const { compareTimeframes } = comparisonModule;

const markets = {
  btc: "BTC/USDT Spot",
  eth: "ETH/USDT Spot",
  xau: "XAU/USDT Perpetual",
};

const styles = {
  scalping: {
    name: "Scalping",
    intervals: ["1m", "5m"],
  },
  intraday: {
    name: "Intraday",
    intervals: ["15m", "1h"],
  },
  swing: {
    name: "Swing",
    intervals: ["4h", "1d"],
  },
};

function statusLabel(status) {
  if (status === "up") return "Possible upward direction";
  if (status === "down") return "Possible downward direction";
  if (status === "wait") return "Wait";
  return "Unavailable";
}

function formatTime(value) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unavailable";

  return (
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(date) + " IST"
  );
}

async function getTimeframe(market, interval, signal) {
  const params = new URLSearchParams({ market, interval });

  const response = await fetch(`/api/market-data?${params}`, {
    cache: "no-store",
    signal,
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(`Could not read ${interval} market data.`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Your session may have expired. Please log in again."
      );
    }

    throw new Error(
      data.error || `Could not load ${interval} market data.`
    );
  }

  if (
    data.exchange !== "OKX" ||
    data.market !== markets[market] ||
    data.interval !== interval ||
    data.candleCount !== 1000 ||
    !Array.isArray(data.candles) ||
    data.candles.length !== 1000
  ) {
    throw new Error(
      `Invalid or incomplete ${interval} market data.`
    );
  }

  return {
    interval,
    exchange: data.exchange,
    fetchedAt: data.fetchedAt,
    candleCount: data.candleCount,
    result: analyzeTimeframe(data.candles),
  };
}

export default function SignalsPage() {
  const [market, setMarket] = useState("btc");
  const [style, setStyle] = useState("scalping");
  const [refresh, setRefresh] = useState(0);

  const [state, setState] = useState({
    key: "",
    loading: true,
    error: "",
    readings: null,
    combined: null,
  });

  const selectionKey = `${market}-${style}-${refresh}`;
  const skipped = market === "xau" && style === "swing";

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    const key = `${market}-${style}-${refresh}`;

    if (market === "xau" && style === "swing") {
      setState({
        key,
        loading: false,
        error: "",
        readings: null,
        combined: null,
      });

      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    setState({
      key,
      loading: true,
      error: "",
      readings: null,
      combined: null,
    });

    async function loadAnalysis() {
      try {
        const intervals = styles[style].intervals;

        const readings = await Promise.all(
          intervals.map((interval) =>
            getTimeframe(market, interval, controller.signal)
          )
        );

        if (readings[0].exchange !== readings[1].exchange) {
          throw new Error("Timeframe data sources do not match.");
        }

        const combined = compareTimeframes(
          readings[0].result,
          readings[1].result
        );

        if (!cancelled) {
          setState({
            key,
            loading: false,
            error: "",
            readings,
            combined,
          });
        }
      } catch (error) {
        controller.abort();

        if (!cancelled) {
          setState({
            key,
            loading: false,
            error: error.message || "Analysis could not be completed.",
            readings: null,
            combined: null,
          });
        }
      }
    }

    loadAnalysis();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [market, style, refresh]);

  const isCurrent = state.key === selectionKey;
  const loading = !skipped && (!isCurrent || state.loading);

  const showResults =
    !skipped &&
    isCurrent &&
    !loading &&
    state.readings &&
    state.combined;

  return (
    <main className="signals-page">
      <div className="signals-container">
        <Link className="signals-back" href="/dashboard">
          ← Dashboard
        </Link>

        <h1>Signals</h1>

        <p className="signals-intro">
          Experimental rule-based analysis using completed OKX candles:
          BTC/USDT and ETH/USDT spot, and XAU/USDT perpetual.
          This is not financial
          advice or a guaranteed trading signal.
        </p>

        <div className="signals-controls">
          <label>
            Market
            <select
              value={market}
              onChange={(event) => {
                const nextMarket = event.target.value;
                setMarket(nextMarket);
                if (nextMarket === "xau" && style === "swing") {
                  setStyle("scalping");
                }
              }}
            >
              {Object.entries(markets).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Trading style
            <select
              value={style}
              onChange={(event) => setStyle(event.target.value)}
            >
              {Object.entries(styles).map(([key, item]) => (
                <option
                  key={key}
                  value={key}
                  disabled={market === "xau" && key === "swing"}
                >
                  {item.name} ({item.intervals.join(" + ")})
                  {market === "xau" && key === "swing"
                    ? " — unavailable"
                    : ""}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setRefresh((value) => value + 1)}
            disabled={loading || skipped}
          >
            Refresh analysis
          </button>
        </div>

        {market === "xau" && (
          <p className="signals-note">
            XAU Swing is temporarily disabled: fewer than 1,000
            completed daily candles were available in our test.
          </p>
        )}
        <div aria-live="polite">
          {skipped && (
            <section className="signals-card">
              <h2>Unavailable</h2>
              <p>XAU Swing is temporarily unavailable.</p>
            </section>
          )}

          {loading && (
            <section className="signals-card">
              <h2>Loading analysis…</h2>
              <p>Checking both timeframes.</p>
            </section>
          )}

          {isCurrent && !loading && state.error && !skipped && (
            <section className="signals-card">
              <h2>Unavailable</h2>
              <p>{state.error}</p>
              <p>
                Please try again. No direction is shown without both
                timeframes.
              </p>
            </section>
          )}

          {showResults && (
            <>
              <section className="signals-card signals-result">
                <p className="signals-eyebrow">
                  {markets[market]} · {styles[style].name} ·{" "}
                  {state.readings[0].exchange}
                </p>

                <h2
                  style={{
                    color:
                      state.combined.status === "down"
                        ? "#ff6b6b"
                        : undefined,
                  }}
                >
                  {statusLabel(state.combined.status)}
                </h2>

                <p>{state.combined.reason}</p>

                <p className="signals-note">
                  Both timeframes must have an active sweep in the same
                  direction. Conflicting or missing agreement means wait.
                </p>
              </section>

              <div className="signals-grid">
                {state.readings.map((reading) => (
                  <section
                    className="signals-card"
                    key={reading.interval}
                  >
                    <h3>{reading.interval} timeframe</h3>

                    <p
                      className="signals-status"
                      style={{
                        color:
                          reading.result.status === "down"
                            ? "#ff6b6b"
                            : undefined,
                      }}
                    >
                      {statusLabel(reading.result.status)}
                    </p>

                    <p>{reading.result.reason}</p>
                    <p>Data source: {reading.exchange}</p>
                    <p>Completed candles: {reading.candleCount}</p>

                    <p>
                      Latest candle closed:{" "}
                      {formatTime(
                        reading.result.latestCandleCloseTime
                      )}
                    </p>

                    <p>Data fetched: {formatTime(reading.fetchedAt)}</p>
                  </section>
                ))}
              </div>
            </>
          )}
        </div>

        <section className="signals-disclaimer">
          <p>
            Analysis uses estimated areas from historical candles—not
            actual orders or liquidation data. Old or repeatedly swept
            areas may still be included. Results have not been proven
            profitable.
          </p>

          <p>
            XAU/USDT perpetual is not spot gold. Perpetual trading can
            involve funding, leverage and liquidation risks. USDT is not
            USD.
          </p>
        </section>
      </div>
    </main>
  );
}