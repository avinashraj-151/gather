import Link from "next/link";
import { CalendarX2 } from "lucide-react";

export default function EventNotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center bg-background px-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <CalendarX2 className="size-6" />
      </span>
      <h1 className="mt-5 font-display text-4xl">This event isn&apos;t available</h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        The link may be wrong, or the organizer hasn&apos;t published this event yet.
      </p>
      <Link href="/" className="mt-6 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">
        Go to Gather
      </Link>
    </main>
  );
}
