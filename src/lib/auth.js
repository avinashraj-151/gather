import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Returns { supabase, user, org } for the logged-in organization, or sends the
// visitor to /login. cache() means layout + page share one lookup per request.
export const requireOrg = cache(async () => {
  const supabase = await createClient();

  // getUser() asks Supabase Auth to verify the session (not just decode the cookie).
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS on organizations only returns the row whose id = auth.uid().
  const { data: org, error } = await supabase
    .from("organizations")
    .select("id, name, email, phone, logo_url, description, is_active")
    .eq("id", user.id)
    .single();

  // Logged in but no organization row (or the database refused the read).
  // Don't redirect to /login here: the proxy would send a logged-in user straight
  // back to /dashboard, causing an endless loop. Throw, and dashboard/error.js shows it.
  if (!org) {
    console.error("[requireOrg] could not load organization:", error?.code, error?.message);
    throw new Error("ORG_NOT_FOUND");
  }
  return { supabase, user, org };
});

// For public pages (like the home page): who is logged in, if anyone. Never redirects.
// Returns { user: null, org: null } for visitors.
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, org: null };

  const { data: org } = await supabase
    .from("organizations")
    .select("id, name, email, logo_url")
    .eq("id", user.id)
    .maybeSingle();

  return { user, org };
});
