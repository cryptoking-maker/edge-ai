import Link from "next/link";

export default function Home() {
  return (
    <main>
      <header>
        <strong>EDGE-AI</strong>
        <Link href="/login">
          <span>Login</span>
        </Link>
      </header>

      <section>
        <p>YOUR TRADING ANALYSIS</p>

        <h1>
          Read the Market.
          <br />
          Find Your Edge.
        </h1>

        <p>
          Explore charts, rule-based signals, and estimated liquidity
          levels for BTC, ETH, and PAXG.
        </p>

        <div>
          <h2>Your market overview</h2>
          <p>Explore live charts and experimental analysis tools.</p>
          <p>Scalping · Intraday · Swing</p>
        </div>
      </section>

      <footer>
        Educational purposes only. Trading involves risk.
      </footer>
    </main>
  );
}