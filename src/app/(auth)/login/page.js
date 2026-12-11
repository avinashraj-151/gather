import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Log in · Gather" };

// searchParams is a Promise in Next 15+. `next` is where to go after login
// (set by src/lib/supabase/proxy.js when it bounces a logged-out visitor).
export default async function LoginPage({ searchParams }) {
  const { next = "" } = await searchParams;

  return (
    <>
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">Welcome back</h1>
      <p className="mt-2 mb-8 text-muted-foreground">Log in to manage your events.</p>
      <LoginForm next={typeof next === "string" ? next : ""} />
    </>
  );
}
