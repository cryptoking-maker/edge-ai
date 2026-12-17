"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { createClient } from "../lib/supabase";

export default function Navigation() {
  const [signedIn, setSignedIn] = useState(null);
  const pathname = usePathname();

  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
    });

    return () => subscription.unsubscribe();
  }, []);

  if (pathname === "/chart" || pathname.startsWith("/chart/")) {
    return null;
  }

  return (
    <nav className="site-nav" aria-label="Main navigation">
      <Link href="/">Home</Link>
      <Link href="/about">About</Link>

      {signedIn === true && (
        <Link href="/dashboard">Dashboard</Link>
      )}

      {signedIn === false && (
        <Link href="/signup">Sign up</Link>
      )}
    </nav>
  );
}