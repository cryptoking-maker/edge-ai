import Link from "next/link";
import "./liquidity.css";

const markets = [
  {
    key: "btc",
    symbol: "BTC/USDT",
    badge: "Spot",
    description: "Bitcoin · OKX Spot",
    name: "BTC",
  },
  {
    key: "eth",
    symbol: "ETH/USDT",
    badge: "Spot",
    description: "Ethereum · OKX Spot",
    name: "ETH",
  },
  {
    key: "xau",
    symbol: "XAU/USDT",
    badge: "Perpetual",
    description: "Gold-related contract · OKX Perpetual",
    name: "XAU",
  },
  {
    key: "paxg",
    symbol: "PAXG/USDT",
    badge: "Perpetual",
    description: "PAX Gold · Temporarily unavailable",
    name: "PAXG",
    unavailable: true,
  },
];

function MarketIcon({ market }) {
  if (market === "btc") {
    return (
      <div className="liq-market-icon liq-icon-btc" aria-hidden="true">
        ₿
      </div>
    );
  }

  if (market === "eth") {
    return (
      <div className="liq-market-icon liq-icon-eth" aria-hidden="true">
        <svg viewBox="0 0 64 90" focusable="false">
          <path d="M32 2 4 46l28 16 28-16L32 2Z" fill="#d8dcff" />
          <path d="M32 2v60l28-16L32 2Z" fill="#949dff" />
          <path d="m4 51 28 37 28-37-28 16L4 51Z" fill="#aeb7ff" />
          <path d="M32 67v21l28-37-28 16Z" fill="#7784f0" />
        </svg>
      </div>
    );
  }

  return (
    <div className="liq-market-icon liq-icon-paxg" aria-hidden="true">
      <svg viewBox="0 0 90 70" focusable="false">
        <path d="m18 34 32-11 22 8-31 12-23-9Z" fill="#ffe66b" />
        <path d="m18 34-5 16 25 10 3-17-23-9Z" fill="#ffbf00" />
        <path d="m41 43 31-12 5 16-39 13 3-17Z" fill="#e69a00" />
        <path d="m29 18 24-9 16 6-23 9-17-6Z" fill="#fff08a" />
        <path d="m29 18-4 13 20 7 1-14-17-6Z" fill="#ffc928" />
        <path d="m46 24 23-9 3 13-27 10 1-14Z" fill="#e9a800" />
      </svg>
    </div>
  );
}

export default function LiquidityPage() {
  return (
    <main className="liq-page">
      <div className="liq-shell">
        <Link href="/dashboard" className="liq-back">
          <span aria-hidden="true">←</span>
          Dashboard
        </Link>

        <header className="liq-hero">
          <div className="liq-drop-ring" aria-hidden="true">
            <svg viewBox="0 0 80 100" focusable="false">
              <defs>
                <linearGradient
                  id="liq-drop-gradient"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <stop offset="0%" stopColor="#b2ffca" />
                  <stop offset="50%" stopColor="#00ef78" />
                  <stop offset="100%" stopColor="#005a2b" />
                </linearGradient>
              </defs>
              <path
                d="M40 4C31 18 10 39 10 61a30 30 0 0 0 60 0C70 39 49 18 40 4Z"
                fill="url(#liq-drop-gradient)"
                stroke="#60ffac"
                strokeWidth="3"
              />
              <path
                d="M24 65c-1-12 5-22 11-31"
                fill="none"
                stroke="#d4ffe3"
                strokeWidth="4"
                strokeLinecap="round"
                opacity=".8"
              />
            </svg>
          </div>

          <div className="liq-hero-copy">
            <h1>
              Liquidity <span>Levels</span>
            </h1>
            <p>
              Choose a market. On the next screen, choose a trading style
              and view estimated levels on its chart.
            </p>
          </div>
        </header>

        <section className="liq-markets" aria-label="Choose a market">
          {markets.map((market) => (
            <article className="liq-card" key={market.key}>
              <div className="liq-card-main">
                <MarketIcon market={market.key} />

                <div className="liq-card-copy">
                  <div className="liq-card-heading">
                    <h2>{market.symbol}</h2>
                    <span
                      className={
                        (market.key === "paxg" || market.key === "xau")
                          ? "liq-badge liq-badge-gold"
                          : "liq-badge"
                      }
                    >
                      {market.badge}
                    </span>
                  </div>

                  <p>{market.description}</p>
                </div>

                {!market.unavailable && (
                  <Link
                    href={`/liquidity/chart?market=${market.key}`}
                    className="liq-chart-button"
                    aria-label={`Open ${market.symbol} ${market.badge} liquidity chart`}
                  >
                    Open Liquidity Chart <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>

              <div className="liq-card-footer">
                <span className="liq-info-icon" aria-hidden="true">
                  i
                </span>
                {market.unavailable
                  ? "PAXG market data is temporarily unavailable"
                  : `Explore estimated levels for ${market.name}`}
              </div>
            </article>
          ))}
        </section>

        <div className="liq-notice">
          <span className="liq-notice-icon" aria-hidden="true">
            ✦
          </span>
          <p>
            Explore <strong>estimated liquidity levels</strong> on your
            selected chart.
          </p>
        </div>

        <p className="liq-disclaimer">
          Levels are experimental estimates from candle data, not actual
          order or liquidation data. XAU/USDT perpetual is not PAXG or
          spot gold. Perpetual trading can involve funding, leverage
          and liquidation risks. USDT is not USD.
        </p>
      </div>
    </main>
  );
}