import Link from "next/link";
import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "../../lib/supabase-server";
import LogoutButton from "../LogoutButton";
import "./dashboard.css";

const charts = [
  {
    key: "xau",
    name: "XAU/USDT",
    type: "Perpetual · OKX",
    href: "/chart",
  },
  {
    key: "btc",
    name: "BTC/USDT",
    type: "Spot · Binance",
    href: "/chart/btc",
  },
  {
    key: "eth",
    name: "ETH/USDT",
    type: "Spot · Binance",
    href: "/chart/eth",
  },
];

const iconStyle = {
  display: "block",
  width: "25px",
  height: "25px",
  flexShrink: 0,
};

function BarsIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      style={iconStyle}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3" y="19" width="6" height="10" rx="1.5" fill="currentColor" />
      <rect x="13" y="11" width="6" height="18" rx="1.5" fill="currentColor" />
      <rect x="23" y="3" width="6" height="26" rx="1.5" fill="currentColor" />
    </svg>
  );
}

function ToolsIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      style={iconStyle}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 4a7 7 0 0 0 8.6 8.7l12 12a2.8 2.8 0 0 1-4 4l-12-12A7 7 0 0 0 1 8l4.3 4.3 4-1.1 1.1-4L6 3.8 5 4Z"
        fill="currentColor"
      />
      <path
        d="m20 5 5-3 4 4-3 5-4 1-13.5 13.5a2.8 2.8 0 0 1-4-4L18 8l2-3Z"
        fill="currentColor"
      />
    </svg>
  );
}

function DropIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      style={iconStyle}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M16 2C12 8 5 15 5 21a11 11 0 0 0 22 0C27 15 20 8 16 2Z"
        fill="currentColor"
      />
      <path
        d="M10 21c0-2 1-4 2-6"
        fill="none"
        stroke="#caffdf"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MarketIcon({ market }) {
  if (market === "xau") {
    return (
      <span className="dash-coin dash-coin-gold" aria-hidden="true">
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
      <span className="dash-coin dash-coin-btc" aria-hidden="true">
        ₿
      </span>
    );
  }

  return (
    <span className="dash-coin dash-coin-eth" aria-hidden="true">
      <svg viewBox="0 0 64 90" focusable="false">
        <path d="M32 2 4 46l28 16 28-16L32 2Z" fill="#d8dcff" />
        <path d="M32 2v60l28-16L32 2Z" fill="#949dff" />
        <path d="m4 51 28 37 28-37-28 16L4 51Z" fill="#aeb7ff" />
        <path d="M32 67v21l28-37-28 16Z" fill="#7784f0" />
      </svg>
    </span>
  );
}

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return (
    <main className="dash-page">
      <div className="dash-shell">
        <header className="dash-header">
          <div className="dash-brand">
            <span className="dash-brand-icon" aria-hidden="true">
              ↗
            </span>

            <strong>
              <span>EDGE-AI</span>
            </strong>
          </div>

          <div className="dash-logout">
            <LogoutButton />
          </div>
        </header>

        <div className="dash-hero">
          <div className="dash-hero-icon" aria-hidden="true">
            <svg viewBox="0 0 100 100" focusable="false">
              <path
                d="M50 12v10"
                stroke="#aaffcb"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle cx="50" cy="10" r="4" fill="#d7ffea" />
              <rect
                x="18"
                y="25"
                width="64"
                height="48"
                rx="17"
                fill="#d8fff0"
              />
              <rect
                x="24"
                y="32"
                width="52"
                height="29"
                rx="13"
                fill="#00381d"
              />
              <circle cx="39" cy="46" r="5" fill="#00f57b" />
              <circle cx="61" cy="46" r="5" fill="#00f57b" />
              <path
                d="M24 78c8-8 44-8 52 0-7 8-16 12-26 12S31 86 24 78Z"
                fill="#78dca6"
              />
            </svg>
          </div>

          <div className="dash-hero-copy">
            <h1>
              Dash<span>board</span>
            </h1>
            <p>Welcome to your trading analysis dashboard.</p>
            <div className="dash-hero-line" aria-hidden="true" />
          </div>
        </div>

        <section className="dash-panel" aria-labelledby="dash-charts-title">
          <div className="dash-panel-heading">
            <span className="dash-heading-icon" aria-hidden="true">
              <BarsIcon />
            </span>
            <h2 id="dash-charts-title">Live Charts</h2>
          </div>

          <div className="dash-chart-list">
            {charts.map((chart) => (
              <Link
                key={chart.key}
                href={chart.href}
                className="dash-chart-row"
              >
                <MarketIcon market={chart.key} />

                <span className="dash-chart-copy">
                  <strong>{chart.name}</strong>
                  <small>{chart.type}</small>
                </span>

                <span className="dash-arrow" aria-hidden="true">
                  ›
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="dash-panel" aria-labelledby="dash-tools-title">
          <div className="dash-panel-heading">
            <span className="dash-heading-icon" aria-hidden="true">
              <ToolsIcon />
            </span>
            <h2 id="dash-tools-title">Explore your tools</h2>
          </div>

          <div className="dash-tools">
            <Link href="/signals" className="dash-tool">
              <span className="dash-tool-icon" aria-hidden="true">
                <BarsIcon />
              </span>
              <span>Signals</span>
              <span className="dash-tool-arrow" aria-hidden="true">
                ›
              </span>
            </Link>

            <Link href="/liquidity" className="dash-tool">
              <span className="dash-tool-icon" aria-hidden="true">
                <DropIcon />
              </span>
              <span>Liquidity Levels</span>
              <span className="dash-tool-arrow" aria-hidden="true">
                ›
              </span>
            </Link>
          </div>
        </section>

        <div className="dash-notice">
          <span aria-hidden="true">✧</span>
          <p>
            Signals and liquidity levels are experimental estimates.
          </p>
        </div>

        <footer className="dash-footer">
          Educational purposes only. Trading involves risk.
          XAU/USDT perpetual is not spot gold. Perpetual trading can involve funding, leverage and liquidation risks. USDT is not USD.
        </footer>
      </div>
    </main>
  );
}