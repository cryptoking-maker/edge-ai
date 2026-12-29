"use client";

import { useState } from "react";
import Link from "next/link";
import "./auth.css";
import { createClient } from "../../lib/supabase";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setMessage(error.message);
      } else {
        window.location.href = "/dashboard";
      }
    } catch {
      setMessage("Could not connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <strong>EDGE-AI</strong>
        <Link href="/">Home</Link>
      </header>

      <section>
        <h1>Login</h1>
        <p>Sign in to your EDGE-AI account.</p>

        <form onSubmit={handleLogin} className="auth-form">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            autoComplete="email"
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            autoComplete="current-password"
          />

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>

          {message && <p role="status">{message}</p>}
        </form>

        <p>
          Need an account? <Link href="/signup">Sign up</Link>
        </p>
        <p>Password reset is coming next.</p>
      </section>

      <footer>
        Educational purposes only. Trading involves risk.
      </footer>
    </main>
  );
}