import Link from "next/link";
import TradingViewChart from "../TradingViewChart";

export default function BtcChartPage() {
  return (
    <main className="chart-page">
      <header className="chart-header">
        <strong>BTC/USDT Spot · Binance</strong>
        <Link href="/dashboard">Dashboard</Link>
      </header>

      <TradingViewChart
        symbol="BINANCE:BTCUSDT"
        chartLabel="BTCUSDT"
        attributionUrl="https://www.tradingview.com/symbols/BINANCE-BTCUSDT/"
      />
    </main>
  );
}