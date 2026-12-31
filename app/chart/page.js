import Link from "next/link";
import TradingViewChart from "./TradingViewChart";

export default function ChartPage() {
  return (
    <main className="chart-page">
      <header className="chart-header">
        <strong>XAU/USDT Perpetual · OKX</strong>
        <Link href="/dashboard">Dashboard</Link>
      </header>

      <TradingViewChart
        symbol="OKX:XAUUSDT.P"
        chartLabel="XAUUSDT Perpetual · OKX"
        attributionUrl="https://www.tradingview.com/symbols/OKX-XAUUSDT.P/"
      />
    </main>
  );
}