import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "../../lib/supabase-server";
import "./chart.css";

export default async function ProtectedLayout({ children }) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return children;
}