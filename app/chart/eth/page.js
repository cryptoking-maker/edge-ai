import Link from "next/link";
import TradingViewChart from "../TradingViewChart";

export default function EthChartPage() {
  return (
    <main className="chart-page">
      <header className="chart-header">
        <strong>ETH/USDT Spot · Binance</strong>
        <Link href="/dashboard">Dashboard</Link>
      </header>

      <TradingViewChart
        symbol="BINANCE:ETHUSDT"
        chartLabel="ETHUSDT"
        attributionUrl="https://www.tradingview.com/symbols/BINANCE-ETHUSDT/"
      />
    </main>
  );
}