import Link from "next/link";

export default function About() {
  return (
    <main>
      <header>
        <strong>EDGE-AI</strong>
        <Link href="/">Home</Link>
      </header>

      <section>
        <h1>About EDGE-AI</h1>

        <p>
          EDGE-AI provides rule-based, chart-derived market analysis
          for BTC/USDT Spot, ETH/USDT Spot and PAXG/USDT Perpetual.
        </p>

        <div>
          <h2>Disclaimer</h2>

          <p>
            EDGE-AI is for educational purposes only. It does not
            provide financial advice or recommend trades. Trading
            involves risk, including the possible loss of your money.
          </p>

          <p>
            Signals and liquidity levels are experimental estimates
            based on candle data and defined rules. They do not reveal
            actual orders or liquidation clusters and are not
            guaranteed to be accurate or profitable.
          </p>

          <p>
            PAXG/USDT Perpetual is a perpetual market, not spot gold.
            Its price can differ from spot gold and XAU/USD. Perpetual
            trading can involve funding payments, leverage and
            liquidation risks. USDT is not USD.
          </p>
        </div>
      </section>

      <footer>
        Educational purposes only. Trading involves risk.
      </footer>
    </main>
  );
}