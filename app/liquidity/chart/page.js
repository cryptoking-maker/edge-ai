import Link from "next/link";
import LiquidityChart from "./LiquidityChart";
import "./chart.css";

const marketNames = {
  btc: "BTC/USDT Spot",
  eth: "ETH/USDT Spot",
  xau: "XAU/USDT Perpetual",
};

export default async function LiquidityChartPage({ searchParams }) {
  const params = await searchParams;
  const market = params?.market;

  if (!Object.hasOwn(marketNames, market)) {
    return (
      <main className="lc-page">
        <h1>Market unavailable</h1>
        <Link href="/liquidity">← Choose a market</Link>
      </main>
    );
  }


  return (
    <LiquidityChart
      market={market}
      marketName={`${marketNames[market]} · OKX`}
    />
  );
}