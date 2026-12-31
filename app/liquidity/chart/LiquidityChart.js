"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  createChart,
  CandlestickSeries,
  ColorType,
  LineStyle,
} from "lightweight-charts";

import { findTurningPoints } from "../../../lib/turning-points.cjs";
import { groupPriceAreas } from "../../../lib/price-areas.cjs";
import { calculateAtr } from "../../../lib/atr.cjs";
import { analyzeTimeframe } from "../../../lib/analyze-timeframe.cjs";
import { selectReactionLevels } from "../../../lib/reaction-levels.cjs";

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

const timeframeColors = ["#e9c65b", "#5bbcff"];

function formatIst(value) {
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

function chartTimeToDate(time) {
  if (typeof time === "number") {
    return new Date(time * 1000);
  }

  if (
    time &&
    typeof time === "object" &&
    Number.isInteger(time.year) &&
    Number.isInteger(time.month) &&
    Number.isInteger(time.day)
  ) {
    return new Date(
      Date.UTC(time.year, time.month - 1, time.day)
    );
  }

  return null;
}

function formatChartTime(time, detailed = false) {
  const date = chartTimeToDate(time);

  if (!date || Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    ...(detailed ? { year: "numeric" } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatPrice(value) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value);
}

async function fetchCandles(market, interval, signal) {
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
      throw new Error("Session expired. Please log in again.");
    }

    throw new Error(
      `${interval}: ${data.error || "Could not load market data."}`
    );
  }

  const expectedMarket = {
    btc: "BTC/USDT Spot",
    eth: "ETH/USDT Spot",
    xau: "XAU/USDT Perpetual",
  }[market];

  if (
    data.exchange !== "OKX" ||
    !expectedMarket ||
    data.market !== expectedMarket ||
    data.interval !== interval ||
    data.candleCount !== 1000 ||
    !Array.isArray(data.candles) ||
    data.candles.length !== 1000
  ) {
    throw new Error(`${interval}: incomplete candle data.`);
  }

  return data;
}

function toChartCandles(candles) {
  const result = candles.map((candle) => ({
    time: Math.floor(Date.parse(candle.openTime) / 1000),
    open: Number(candle.open),
    high: Number(candle.high),
    low: Number(candle.low),
    close: Number(candle.close),
  }));

  if (
    result.some(
      (candle) =>
        !Number.isFinite(candle.time) ||
        !Number.isFinite(candle.open) ||
        !Number.isFinite(candle.high) ||
        !Number.isFinite(candle.low) ||
        !Number.isFinite(candle.close)
    )
  ) {
    throw new Error("Invalid chart candle data.");
  }

  return result;
}

function calculateLevels(data) {
  const candles = data.candles;
  const atr = calculateAtr(candles);

  if (!Number.isFinite(atr) || atr <= 0) {
    throw new Error(`${data.interval}: ATR is unavailable.`);
  }

  const points = findTurningPoints(candles);
  const areas = groupPriceAreas(points, atr);
  const referencePrice = Number(candles[candles.length - 1].close);

  const selected = selectReactionLevels(
    candles,
    areas,
    atr,
    referencePrice
  );

  function simplify(area, side) {
    if (!area) return null;

    const firstIndex = Math.min(
      ...area.points.map((point) => point.index)
    );

    return {
      side,
      min: area.min,
      max: area.max,
      price: area.price,
      rating: area.rating,
      reactions: area.reactions,
      confirmedAt: candles[firstIndex + 2].closeTime,
    };
  }

  let sweepInfo;

  try {
    const analysis = analyzeTimeframe(candles);

    sweepInfo = {
      status: analysis.status,
      reason: analysis.reason,
      active: analysis.active.map((sweep) => ({
        direction: sweep.direction,
        min: sweep.area?.min,
        max: sweep.area?.max,
        closeTime: candles[sweep.candleIndex]?.closeTime,
      })),
      error: "",
    };
  } catch {
    // An analysis failure must not be shown as "no sweep".
    sweepInfo = {
      status: "",
      reason: "",
      active: [],
      error: "Sweep analysis unavailable.",
    };
  }

  return {
    interval: data.interval,
    sweepInfo,
    closeTime: candles[candles.length - 1].closeTime,
    fetchedAt: data.fetchedAt,
    above: simplify(selected.above, "Above"),
    below: simplify(selected.below, "Below"),
  };
}

export default function LiquidityChart({ market, marketName }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const linesRef = useRef([]);

  const [style, setStyle] = useState("");
  const [interval, setInterval] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [state, setState] = useState({
    key: "",
    loading: false,
    error: "",
    chartCloseTime: "",
    levels: [],
  });

  const selectionKey = `${market}-${style}-${interval}-${refresh}`;
  const isCurrent = state.key === selectionKey;
  const loading = Boolean(
    style && interval && (!isCurrent || state.loading)
  );

  useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: {
          type: ColorType.Solid,
          color: "#080d0a",
        },
        textColor: "#c5d4c8",
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: "#17231b" },
        horzLines: { color: "#17231b" },
      },
      rightPriceScale: {
        borderColor: "#395341",
      },
      timeScale: {
        borderColor: "#395341",
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time) => formatChartTime(time),
      },
      localization: {
        timeFormatter: (time) => `${formatChartTime(time, true)} IST`,
      },
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: "#36c782",
      downColor: "#ef6464",
      borderVisible: false,
      wickUpColor: "#36c782",
      wickDownColor: "#ef6464",
    });

    chartRef.current = chart;
    seriesRef.current = series;

    const observer = new ResizeObserver(() => {
      chart.applyOptions({
        width: container.clientWidth,
        height: container.clientHeight,
      });
    });

    observer.observe(container);

    return () => {
      observer.disconnect();
      linesRef.current = [];
      chartRef.current = null;
      seriesRef.current = null;
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    if (!style || !interval) return;

    const key = `${market}-${style}-${interval}-${refresh}`;
    const series = seriesRef.current;

    if (!series) return;

    for (const line of linesRef.current) {
      series.removePriceLine(line);
    }

    linesRef.current = [];
    series.setData([]);

    setState({
      key,
      loading: true,
      error: "",
      chartCloseTime: "",
      levels: [],
    });

    async function loadCandlesAndLevels() {
      try {
        const intervals = styles[style].intervals;

        const datasets = await Promise.all(
          intervals.map((item) =>
            fetchCandles(market, item, controller.signal)
          )
        );

        if (datasets[0].exchange !== datasets[1].exchange) {
          throw new Error("Timeframe data sources do not match.");
        }
        const chartData = datasets.find(
          (data) => data.interval === interval
        );

        if (!chartData) {
          throw new Error("Selected chart timeframe is unavailable.");
        }

        const chartCandles = toChartCandles(chartData.candles);
        const levels = datasets.map(calculateLevels);

        if (cancelled) return;

        series.setData(chartCandles);

        levels.forEach((timeframeLevels, index) => {
          for (const level of [
            timeframeLevels.above,
            timeframeLevels.below,
          ]) {
            if (!level) continue;

            const line = series.createPriceLine({
              price: level.price,
              color: timeframeColors[index],
              lineWidth: 2,
              lineStyle:
                level.rating === "powerful"
                  ? LineStyle.Solid
                  : LineStyle.Dashed,
              axisLabelVisible: true,
              title: `${timeframeLevels.interval} ${level.rating}`,
            });

            linesRef.current.push(line);
          }
        });

        chartRef.current.timeScale().fitContent();

        setState({
          key,
          loading: false,
          error: "",
          chartCloseTime:
            chartData.candles[chartData.candles.length - 1]
              .closeTime,
          levels,
        });
      } catch (error) {
        if (cancelled) return;

        for (const line of linesRef.current) {
          series.removePriceLine(line);
        }

        linesRef.current = [];
        series.setData([]);

        setState({
          key,
          loading: false,
          error: error.message || "Could not load the chart.",
          chartCloseTime: "",
          levels: [],
        });
      }
    }

    loadCandlesAndLevels();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [market, style, interval, refresh]);

  function chooseStyle(nextStyle) {
    if (market === "xau" && nextStyle === "swing") return;

    setStyle(nextStyle);
    setInterval(styles[nextStyle].intervals[0]);
  }

  function renderLevel(level) {
    if (!level) {
      return <span>No eligible level within 10 ATR.</span>;
    }

    return (
      <span>
        {formatPrice(level.min)}–{formatPrice(level.max)}
        {" · "}
        midpoint {formatPrice(level.price)}
        {" · "}
        {level.rating}
        {" · "}
        {level.reactions} counted reaction
        {level.reactions === 1 ? "" : "s"}
        {" · "}
        first point confirmed {formatIst(level.confirmedAt)}
      </span>
    );
  }

  return (
    <main className="lc-page">
      <div className="lc-top">
        <Link href="/liquidity">← Markets</Link>
        <h1>{marketName}</h1>
      </div>

      <p>Choose a trading style:</p>

      <div className="lc-buttons">
        {Object.entries(styles).map(([key, item]) => (
          <button
            key={key}
            type="button"
            className={style === key ? "lc-selected" : ""}
            disabled={market === "xau" && key === "swing"}
            onClick={() => chooseStyle(key)}
          >
            {item.name}
          </button>
        ))}
      </div>


      {market === "xau" && (
        <p className="lc-note">
          XAU Swing is temporarily disabled: fewer than 1,000
          completed daily candles were available in our test.
        </p>
      )}
      {style && (
        <>
          <p>Chart timeframe:</p>

          <div className="lc-buttons">
            {styles[style].intervals.map((item) => (
              <button
                key={item}
                type="button"
                className={interval === item ? "lc-selected" : ""}
                onClick={() => setInterval(item)}
              >
                {item}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setRefresh((value) => value + 1)}
              disabled={loading}
            >
              Refresh chart and levels
            </button>
          </div>
        </>
      )}

      <div className="lc-message" aria-live="polite">
        {!style && "Choose a style to load the chart."}

        {loading && "Loading both timeframes and calculating levels…"}

        {isCurrent && !loading && state.error && (
          <span>Unavailable: {state.error}</span>
        )}

        {isCurrent &&
          !loading &&
          !state.error &&
          state.chartCloseTime && (
            <span>
              Chart’s latest candle closed:{" "}
              {formatIst(state.chartCloseTime)}
            </span>
          )}
      </div>

      <div
        className="lc-chart"
        ref={containerRef}
        aria-label={`${marketName} ${interval || ""} candlestick chart`}
      />

      {isCurrent && !loading && !state.error && state.levels.length > 0 && (
        <section aria-label="Experimental estimated liquidity levels">
          <h2>Experimental estimated levels</h2>

          {state.levels.map((item, index) => (
            <div key={item.interval}>
              <h3 style={{ color: timeframeColors[index] }}>
                {item.interval}
              </h3>

              <h4>Recent estimated sweeps</h4>

              {item.sweepInfo.error ? (
                <p>{item.sweepInfo.error}</p>
              ) : (
                <>
                  <p>
                    Status: {item.sweepInfo.status}
                    {" · "}
                    {item.sweepInfo.reason}
                  </p>

                  {item.sweepInfo.active.length === 0 ? (
                    <p>No active sweep in the latest three completed candles.</p>
                  ) : (
                    <>
                      <ul>
                        {item.sweepInfo.active.slice(0, 10).map((sweep, sweepIndex) => (
                          <li key={sweepIndex}>
                            <strong
                              style={{
                                color:
                                  sweep.direction === "down"
                                    ? "#ef6464"
                                    : "#36c782",
                              }}
                            >
                              {sweep.direction === "up"
                                ? "Upward"
                                : "Downward"}
                            </strong>
                            {" · "}
                            Area:{" "}
                            {Number.isFinite(sweep.min) &&
                            Number.isFinite(sweep.max)
                              ? `${formatPrice(sweep.min)}–${formatPrice(sweep.max)}`
                              : "Unavailable"}
                            {" · "}
                            Candle closed: {formatIst(sweep.closeTime)}
                          </li>
                        ))}
                      </ul>

                      {item.sweepInfo.active.length > 10 && (
                        <p>
                          Showing 10 of {item.sweepInfo.active.length} active
                          sweeps.
                        </p>
                      )}
                    </>
                  )}
                </>
              )}

              <p>
                <strong>Above:</strong> {renderLevel(item.above)}
              </p>

              <p>
                <strong>Below:</strong> {renderLevel(item.below)}
              </p>

              <p className="lc-note">
                Latest {item.interval} candle closed:{" "}
                {formatIst(item.closeTime)}
                {" · "}
                Fetched: {formatIst(item.fetchedAt)}
              </p>
            </div>
          ))}
        </section>
      )}

      <p className="lc-note">
        Solid lines mean powerful; dashed lines mean weak. Each line
        marks the midpoint of an estimated area. Powerful currently means
        at least two counted reactions of 2 ATR; weak means fewer.
      </p>

      <p className="lc-note">
        Areas use the latest 1,000 completed candles per timeframe.
        Reactions are descriptive: current snapshot boundaries and ATR
        are applied to earlier candles. Ratings and the 10 ATR distance
        filter are experimental, not verified predictions. Candle-derived
        levels do not reveal actual orders or liquidation clusters.
      </p>

      <p className="lc-note">
        Recent sweeps use the existing Signals timeframe rules and cover
        the latest three completed candles. Their areas can differ from
        the experimental levels shown above. A sweep is an estimate,
        not proof of actual orders or a trading recommendation.
      </p>

      <p className="lc-note">
        This chart and its levels are manually refreshed, not live.
        Chart time labels and displayed timestamps are in IST.
      </p>

      <p className="lc-note">
        Charts powered by{" "}
        <a
          href="https://www.tradingview.com/"
          target="_blank"
          rel="noreferrer"
        >
          TradingView Lightweight Charts
        </a>
        .
      </p>

      <p className="lc-note">
        XAU/USDT perpetual is not spot gold. Perpetual trading can involve
        funding, leverage and liquidation risks. USDT is not USD.
      </p>
    </main>
  );
}