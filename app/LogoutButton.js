"use client";

import { useState } from "react";
import { createClient } from "../lib/supabase";

export default function LogoutButton() {
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        alert("Could not log out. Please try again.");
        setLoading(false);
        return;
      }

      window.location.href = "/";
    } catch {
      alert("Could not log out. Please try again.");
      setLoading(false);
    }
  }

  return (
    <button type="button" onClick={handleLogout} disabled={loading}>
      {loading ? "Logging out..." : "Logout"}
    </button>
  );
}