"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/actions/auth";

// Shown when anything inside /dashboard throws, e.g. the organization row can't be loaded.
export default function DashboardError({ reset }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center px-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <TriangleAlert className="size-6" />
      </span>
      <h1 className="mt-4 text-xl font-medium">We couldn&apos;t load your organization</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Please try again. If it keeps happening, log out and sign in again.
      </p>
      <div className="mt-6 flex gap-3">
        <Button variant="outline" size="lg" className="rounded-full px-5" onClick={() => reset()}>
          Try again
        </Button>
        <form action={logout}>
          <Button type="submit" size="lg" className="rounded-full px-5">
            Log out
          </Button>
        </form>
      </div>
    </div>
  );
}
