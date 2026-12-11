"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dialog, DropdownMenu } from "radix-ui";
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MoreHorizontal,
  Palette,
  Pencil,
  Send,
  Ticket,
  Trash2,
  Undo2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteEvent } from "@/lib/actions/events";
import { setEventStatus } from "@/lib/actions/publish";

const emptySubscribe = () => () => {};

function useClientOrigin() {
  const host = useSyncExternalStore(
    emptySubscribe,
    () => window.location.host,
    () => "gather.app"
  );
  const origin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://gather.app"
  );
  return { host, origin };
}

export function EventHeaderActions({ eventId, eventName, slug, status }) {
  const { origin } = useClientOrigin();
  const router = useRouter();
  const [confirm, setConfirm] = useState(null); // "delete" | "cancel" | null
  const [isDeleting, startDelete] = useTransition();
  const [isCancelling, startCancel] = useTransition();

  const isVisible = status === "published" || status === "closed";
  const publicPath = `/event/${slug}`;
  const fullUrl = `${origin}${publicPath}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success("Event link copied");
    } catch {
      toast.error("Couldn't copy automatically.");
    }
  };

  const handlePublicClick = (e) => {
    if (!isVisible) {
      e.preventDefault();
      toast.info("Publish your event first to view the public page.");
    }
  };

  const handleDelete = () => {
    startDelete(async () => {
      const res = await deleteEvent(eventId);
      if (res?.error) {
        toast.error(res.error);
        setConfirm(null);
      }
    });
  };

  // Cancelling hides the public page and stops registrations; existing registrations stay.
  const handleCancel = () => {
    startCancel(async () => {
      const res = await setEventStatus(eventId, "cancelled");
      setConfirm(null);
      if (res?.error) return toast.error(res.error);
      toast.success("Event cancelled. Its public page is no longer available.");
      router.refresh();
    });
  };

  const handleRestore = async () => {
    const res = await setEventStatus(eventId, "draft");
    if (res?.error) return toast.error(res.error);
    toast.success("Event restored as a draft. Publish it again when you're ready.");
    router.refresh();
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          asChild
          variant="outline"
          className="h-9 rounded-xl border-foreground/12 bg-card px-3.5 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(34,28,27,0.04)] hover:border-foreground/20 hover:bg-muted/60"
        >
          <Link href={`/dashboard/events/${eventId}/edit`}>
            <Pencil className="size-3.5" data-icon="inline-start" />
            Edit event
          </Link>
        </Button>

        <Button
          asChild
          className="h-9 rounded-xl px-4 text-sm font-medium shadow-xs"
        >
          <a
            href={publicPath}
            target="_blank"
            rel="noreferrer"
            onClick={handlePublicClick}
          >
            View public page
            <ExternalLink className="size-3.5" data-icon="inline-end" />
          </a>
        </Button>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="More event actions"
              className="size-9 rounded-xl border-foreground/12 bg-card text-foreground shadow-[0_1px_2px_rgba(34,28,27,0.04)] hover:border-foreground/20 hover:bg-muted/60"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="z-50 min-w-[200px] rounded-xl border border-foreground/[0.08] bg-card p-1.5 shadow-[0_14px_36px_-12px_rgba(34,28,27,0.22)]"
            >
              <DropdownMenu.Item
                onSelect={handleCopy}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted"
              >
                <Copy className="size-3.5 text-muted-foreground" />
                Copy public link
              </DropdownMenu.Item>

              <DropdownMenu.Separator className="my-1 h-px bg-border" />

              <DropdownMenu.Item asChild>
                <Link
                  href={`/dashboard/events/${eventId}/builder`}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted"
                >
                  <Palette className="size-3.5 text-muted-foreground" />
                  Landing page
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href={`/dashboard/events/${eventId}/form`}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted"
                >
                  <FileText className="size-3.5 text-muted-foreground" />
                  Registration form
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href={`/dashboard/events/${eventId}/tickets`}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted"
                >
                  <Ticket className="size-3.5 text-muted-foreground" />
                  Tickets &amp; capacity
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Item asChild>
                <Link
                  href={`/dashboard/events/${eventId}/publish`}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted"
                >
                  <Send className="size-3.5 text-muted-foreground" />
                  Publishing settings
                </Link>
              </DropdownMenu.Item>

              <DropdownMenu.Separator className="my-1 h-px bg-border" />

              {status === "cancelled" ? (
                <DropdownMenu.Item
                  onSelect={handleRestore}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted"
                >
                  <Undo2 className="size-3.5 text-muted-foreground" />
                  Restore as draft
                </DropdownMenu.Item>
              ) : (
                <DropdownMenu.Item
                  onSelect={() => setConfirm("cancel")}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-muted focus:bg-muted"
                >
                  <XCircle className="size-3.5 text-muted-foreground" />
                  Cancel event
                </DropdownMenu.Item>
              )}

              <DropdownMenu.Item
                onSelect={() => setConfirm("delete")}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-destructive outline-none transition-colors hover:bg-destructive/10 focus:bg-destructive/10"
              >
                <Trash2 className="size-3.5" />
                Delete event
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      {/* Confirmation dialog for Delete and Cancel */}
      <Dialog.Root open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-xs" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-foreground/[0.08] bg-card p-6 shadow-xl">
            <Dialog.Title className="font-heading text-lg font-bold tracking-tight text-foreground">
              {confirm === "cancel" ? "Cancel this event?" : "Delete this event?"}
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {confirm === "cancel" ? (
                <>
                  <strong className="font-medium text-foreground">{eventName}</strong> will stop
                  taking registrations and its public page will be taken offline. Existing
                  registrations are kept, and you can restore the event later.
                </>
              ) : (
                <>
                  <strong className="font-medium text-foreground">{eventName}</strong>, its landing
                  page, form fields, ticket categories, and registrations will be permanently removed.
                </>
              )}
            </Dialog.Description>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting || isCancelling}
                onClick={() => setConfirm(null)}
                className="h-9 rounded-xl px-4 text-sm"
              >
                {confirm === "cancel" ? "Keep event" : "Cancel"}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isDeleting || isCancelling}
                onClick={confirm === "cancel" ? handleCancel : handleDelete}
                className="h-9 rounded-xl px-4 text-sm"
              >
                {isDeleting || isCancelling ? (
                  <>
                    <Loader2 className="animate-spin" data-icon="inline-start" />
                    {isCancelling ? "Cancelling…" : "Deleting…"}
                  </>
                ) : confirm === "cancel" ? (
                  "Cancel event"
                ) : (
                  "Delete event"
                )}
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

export function ShareEventCard({ slug, status }) {
  const { host, origin } = useClientOrigin();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const isVisible = status === "published" || status === "closed";
  const publicPath = `/event/${slug}`;
  const displayUrl = `${host}${publicPath}`;
  const fullUrl = `${origin}${publicPath}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      toast.success("Event link copied to clipboard");
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy automatically.");
    }
  };

  const handlePreviewClick = (e) => {
    if (!isVisible) {
      e.preventDefault();
      toast.info("Publish your event first to open the live page.");
    }
  };

  return (
    <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
      <h2 className="flex items-center gap-2 font-heading text-base font-bold tracking-tight text-foreground">
        <Globe className="size-4 text-foreground/80" />
        Share your event
      </h2>

      <div className="mt-3.5 flex items-center overflow-hidden rounded-xl border border-input bg-background/55">
        <span className="min-w-0 flex-1 truncate px-3.5 py-2.5 text-sm font-medium text-foreground">
          {displayUrl}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy event link"
          title="Copy link"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border-l border-input bg-card text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}
        </button>
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        Anyone can view and register without an account.
      </p>

      <div className="mt-3.5 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={handleCopy}
          className="h-9 rounded-xl border-foreground/12 bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted/60"
        >
          {copied ? (
            <>
              <Check className="size-3.5 text-emerald-600" data-icon="inline-start" /> Copied
            </>
          ) : (
            <>
              <Copy className="size-3.5" data-icon="inline-start" /> Copy link
            </>
          )}
        </Button>

        <a
          href={publicPath}
          target="_blank"
          rel="noreferrer"
          onClick={handlePreviewClick}
          className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
            isVisible
              ? "text-primary hover:underline"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          Preview page
          <ExternalLink className="size-3.5" />
        </a>
      </div>
    </section>
  );
}

export function RegistrationControlsCard({ eventId, initialStatus, canPublish }) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [busy, setBusy] = useState(false);

  const isPublished = status === "published";
  const isClosed = status === "closed";
  const isCancelled = status === "cancelled";

  const handleToggle = async (nextStatus) => {
    if (nextStatus === "published" && !canPublish) {
      toast.error("Add at least one ticket category before publishing.");
      router.push(`/dashboard/events/${eventId}/tickets`);
      return;
    }

    setBusy(true);
    const res = await setEventStatus(eventId, nextStatus);
    setBusy(false);

    if (res?.error) {
      toast.error(res.error);
      return;
    }

    setStatus(res.status);
    router.refresh();

    if (res.status === "closed") {
      toast.success("Registrations closed — your page stays visible.");
    } else if (res.status === "published") {
      toast.success(isClosed ? "Registrations reopened." : "Your event is now live!");
    } else if (res.status === "draft") {
      toast.success("Event restored as a draft.");
    }
  };

  return (
    <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
      <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
        Registration controls
      </h2>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        {isCancelled ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">
            <span className="size-1.5 rounded-full bg-destructive" />
            Cancelled
          </span>
        ) : isPublished ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <span className="size-1.5 rounded-full bg-emerald-600" />
            Open
          </span>
        ) : isClosed ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            <span className="size-1.5 rounded-full bg-muted-foreground/60" />
            Closed
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-xs font-semibold text-amber-800">
            <span className="size-1.5 rounded-full bg-amber-600" />
            Draft
          </span>
        )}

        {isCancelled ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => handleToggle("draft")}
            className="h-9 rounded-xl border-foreground/12 bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted/60"
          >
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Restore as draft
          </Button>
        ) : isPublished ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => handleToggle("closed")}
            className="h-9 rounded-xl border-foreground/12 bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted/60"
          >
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Close registrations
          </Button>
        ) : isClosed ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => handleToggle("published")}
            className="h-9 rounded-xl border-foreground/12 bg-card px-3.5 text-xs font-medium text-foreground hover:bg-muted/60"
          >
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Reopen registrations
          </Button>
        ) : (
          <Button
            type="button"
            disabled={busy}
            onClick={() => handleToggle("published")}
            className="h-9 rounded-xl px-4 text-xs font-medium shadow-xs"
          >
            {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Publish event
          </Button>
        )}
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {isCancelled
          ? "This event is cancelled: the public page is offline and registrations are stopped."
          : isPublished
          ? "Closing registration keeps your page visible."
          : isClosed
            ? "Your page stays visible while new registrations are paused."
            : "Publish your event to open registration and share your link."}
      </p>
    </section>
  );
}
