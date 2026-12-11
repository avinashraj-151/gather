import Link from "next/link";
import { EyeOff } from "lucide-react";

// Shown only to the logged-in owner when they open their own draft event.
// Visitors never see drafts: RLS hides them, so they get the "not available" page.
export function DraftBanner({ eventId }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-[#221c1b] px-4 py-2.5 text-center text-sm text-white">
      <span className="inline-flex items-center gap-2 font-medium">
        <EyeOff className="size-4" /> Draft preview
      </span>
      <span className="text-white/70">Only you can see this page. Visitors can&apos;t open it until you publish.</span>
      <Link
        href={`/dashboard/events/${eventId}/publish`}
        className="font-semibold underline underline-offset-4 hover:text-white/80"
      >
        Publish event
      </Link>
    </div>
  );
}
