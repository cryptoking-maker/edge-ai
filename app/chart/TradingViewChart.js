"use client";

import { useEffect, useRef } from "react";

export default function TradingViewChart({
  symbol = "BINANCE:PAXGUSDT.P",
  chartLabel = "PAXGUSDT.P",
  attributionUrl = "https://www.tradingview.com/symbols/BINANCE-PAXGUSDT.P/",
}) {
  const container = useRef(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;

    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    element.appendChild(widget);

    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;

    script.innerHTML = JSON.stringify({
      autosize: true,
      symbol: symbol,
      interval: "1",
      timezone: "Etc/UTC",
      theme: "dark",
      style: "1",
      locale: "en",
      allow_symbol_change: false,
    });

    element.appendChild(script);

    return () => {
      element.replaceChildren();
    };
  }, [symbol]);

  return (
    <div className="chart-widget-area">
      <div
        className="tradingview-widget-container"
        ref={container}
      />

      <div className="tradingview-widget-copyright">
        <a
          href={attributionUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {chartLabel} chart
        </a>{" "}
        by TradingView
      </div>
    </div>
  );
}