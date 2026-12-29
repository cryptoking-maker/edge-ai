import Link from "next/link";
import HomeAnimation from "./HomeAnimation";
import "./home.css";
import "./home-reset.css";
import "./home-compact.css";
import "./home-animation.css";

function MarketIcon({ market }) {
  if (market === "paxg") {
    return (
      <span className="home-coin home-coin-gold" aria-hidden="true">
        <svg viewBox="0 0 90 70" focusable="false">
          <path d="m18 34 32-11 22 8-31 12-23-9Z" fill="#ffe66b" />
          <path d="m18 34-5 16 25 10 3-17-23-9Z" fill="#ffbf00" />
          <path d="m41 43 31-12 5 16-39 13 3-17Z" fill="#e69a00" />
          <path d="m29 18 24-9 16 6-23 9-17-6Z" fill="#fff08a" />
          <path d="m29 18-4 13 20 7 1-14-17-6Z" fill="#ffc928" />
          <path d="m46 24 23-9 3 13-27 10 1-14Z" fill="#e9a800" />
        </svg>
      </span>
    );
  }

  if (market === "btc") {
    return (
      <span className="home-coin home-coin-btc" aria-hidden="true">
        ₿
      </span>
    );
  }

  return (
    <span className="home-coin home-coin-eth" aria-hidden="true">
      <svg viewBox="0 0 64 90" focusable="false">
        <path d="M32 2 4 46l28 16 28-16L32 2Z" fill="#d8dcff" />
        <path d="M32 2v60l28-16L32 2Z" fill="#949dff" />
        <path d="m4 51 28 37 28-37-28 16L4 51Z" fill="#aeb7ff" />
        <path d="M32 67v21l28-37-28 16Z" fill="#7784f0" />
      </svg>
    </span>
  );
}

const markets = [
  { key: "paxg", name: "PAXG/USDT", type: "Perpetual · Binance" },
  { key: "btc", name: "BTC/USDT", type: "Spot · Binance" },
  { key: "eth", name: "ETH/USDT", type: "Spot · Binance" },
];

function Preview({ type }) {
  if (type === "dashboard") {
    return (
      <div className="home-mock home-mock-dashboard">
        <div className="home-mock-top">
          <b>↗ EDGE-AI</b>
          <span>Dashboard</span>
        </div>

        <div className="home-mock-heading">Dashboard</div>

        <div className="home-mock-panel">
          <strong>▥ Live Charts</strong>

          {markets.map((market) => (
            <div className="home-mock-row" key={market.key}>
              <MarketIcon market={market.key} />
              <b>{market.name}</b>
              <span>{market.type}</span>
              <em>›</em>
            </div>
          ))}
        </div>

        <div className="home-mock-panel">
          <strong>Explore your tools</strong>
          <div className="home-mock-tools">
            <span>▥ Signals →</span>
            <span>◈ Liquidity Levels →</span>
          </div>
        </div>
      </div>
    );
  }

  if (type === "signals") {
    return (
      <div className="home-mock">
        <div className="home-mock-top">
          <b>Signals</b>
          <span>Experimental analysis</span>
        </div>

        <div className="home-mock-filters">
          <span>BTC/USDT Spot ⌄</span>
          <span>Scalping ⌄</span>
          <span>Refresh</span>
        </div>

        <div className="home-mock-signal">
          <small>BTC/USDT SPOT · SCALPING</small>
          <strong>Wait</strong>
          <span>Timeframes do not have matching active sweeps.</span>
        </div>

        <div className="home-mock-tools">
          <span>1m timeframe<br /><b>Wait</b></span>
          <span>5m timeframe<br /><b>Possible upward direction</b></span>
        </div>
      </div>
    );
  }

  if (type === "markets") {
    const orderedMarkets = [markets[1], markets[2], markets[0]];

    return (
      <div className="home-mock home-mock-markets">
        <div className="home-mock-top">
          <b>◈ Liquidity Levels</b>
          <span>Choose a market</span>
        </div>

        {orderedMarkets.map((market) => (
          <div className="home-mock-market" key={market.key}>
            <MarketIcon market={market.key} />
            <b>{market.name}</b>
            <span>{market.key === "paxg" ? "Perpetual" : "Spot"}</span>
            <em>Open chart →</em>
          </div>
        ))}

        <p className="home-mock-note">
          Estimated levels based on historical candles.
        </p>
      </div>
    );
  }

  return (
    <div className="home-mock">
      <div className="home-mock-top">
        <b>{type === "live" ? "PAXG/USDT Perpetual" : "BTC/USDT Spot"}</b>
        <span>{type === "live" ? "Chart illustration" : "Estimated levels"}</span>
      </div>

      <div className="home-mock-filters">
        <span>1m</span>
        <span>5m</span>
        <span>{type === "live" ? "Chart" : "Scalping"}</span>
      </div>

      <div className="home-mock-chart">
        {type === "levels" && (
          <>
            <div className="home-chart-level home-chart-level-top">
              <span>Estimated level</span>
            </div>
            <div className="home-chart-level home-chart-level-bottom">
              <span>Estimated level</span>
            </div>
          </>
        )}

        <svg
          viewBox="0 0 500 145"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points="0,35 20,45 38,38 55,58 72,49 90,66 108,53 125,72 142,63 160,88 178,76 195,100 213,91 230,110 248,97 265,106 283,84 300,94 318,75 335,88 352,72 370,98 388,83 405,67 423,80 440,59 458,73 475,55 500,68"
            fill="none"
            stroke="#16e994"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <span className="home-chart-label">Illustration only</span>
      </div>
    </div>
  );
}

const features = [
  {
    type: "dashboard",
    tag: "DASHBOARD",
    title: "Your tools, in one place.",
    description:
      "Explore the available markets and open your charts, signals, and liquidity tools from one dashboard.",
    href: "/dashboard",
    link: "Explore Dashboard",
  },
  {
    type: "live",
    tag: "LIVE CHARTS",
    title: "See the market.",
    description:
      "Open TradingView charts for BTC/USDT Spot, ETH/USDT Spot, and PAXG/USDT Perpetual.",
    href: "/dashboard",
    link: "Explore Charts",
  },
  {
    type: "signals",
    tag: "SIGNALS",
    title: "Explore rule-based signals.",
    description:
      "Compare two timeframes using experimental analysis of completed candles. When they do not agree, the result is wait.",
    href: "/signals",
    link: "Explore Signals",
  },
  {
    type: "markets",
    tag: "LIQUIDITY LEVELS",
    title: "Choose your market.",
    description:
      "Select BTC, ETH, or PAXG to explore estimated levels based on historical candle data.",
    href: "/liquidity",
    link: "Explore Markets",
  },
  {
    type: "levels",
    tag: "LIQUIDITY CHART",
    title: "Explore estimated levels.",
    description:
      "View experimental levels from two timeframes on a chart. These are estimates—not actual orders or liquidation data.",
    href: "/liquidity",
    link: "Explore Liquidity",
  },
];

export default function Home() {
  return (
    <main className="edge-home">
      <HomeAnimation />
      <header className="home-header">
        <strong className="home-brand">↗ EDGE-AI</strong>
        <Link className="home-login" href="/login">Login</Link>
      </header>

      <section className="home-hero">
        <div className="home-badge">✦ &nbsp; YOUR TRADING ANALYSIS</div>

        <h1>
          Read the Market.<br />
          <span>Find Your Edge.</span>
        </h1>

        <p>
          Explore charts, rule-based signals, and estimated liquidity levels
          for BTC, ETH, and PAXG.
        </p>

        <div className="home-actions">
          <Link className="home-primary" href="/signup">
            Get Started <span>→</span>
          </Link>

          <a className="home-secondary" href="#features">
            See It in Action <span>↓</span>
          </a>
        </div>

        <div className="home-hero-preview">
          <Preview type="dashboard" />
          <p>Illustrative preview of the EDGE-AI dashboard</p>
        </div>
      </section>

      <section id="features" className="home-features">
        <div className="home-section-heading">
          <div className="home-badge">◉ &nbsp; FEATURES</div>
          <h2>See it in <span>action.</span></h2>
          <p>Explore the tools available inside EDGE-AI.</p>
        </div>

        {features.map((feature) => (
          <article className="home-feature" key={feature.type}>
            <div className="home-feature-copy">
              <div className="home-feature-tag">{feature.tag}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <Link href={feature.href}>
                {feature.link} <span>→</span>
              </Link>
            </div>

            <div className="home-feature-image">
              <div className="home-browser">
                <div className="home-browser-bar">
                  <div className="home-browser-dots">
                    <i /><i /><i />
                  </div>
                  <span>EDGE-AI / {feature.tag.toLowerCase()}</span>
                </div>
                <Preview type={feature.type} />
              </div>

              <p className="home-preview-caption">
                Illustration · Actual interface may differ
              </p>
            </div>
          </article>
        ))}
      </section>

      <footer className="home-footer">
        <strong>EDGE-AI</strong>
        <p>Educational purposes only. Trading involves risk.</p>
        <p>
          Signals and liquidity levels are experimental estimates,
          not financial advice.
        </p>
        <p>PAXG/USDT perpetual is not spot gold. USDT is not USD.</p>
        <Link href="/about">About &amp; Disclaimer</Link>
        <div className="home-founder">Founded &amp; Designed by Bicky</div>
      </footer>
    </main>
  );
}