import Link from "next/link";
import TradingViewChart from "./TradingViewChart";

export default function ChartPage() {
  return (
    <main className="chart-page">
      <header className="chart-header">
        <strong>PAXG/USDT Perpetual</strong>
        <Link href="/dashboard">Dashboard</Link>
      </header>

      <TradingViewChart />
    </main>
  );
}