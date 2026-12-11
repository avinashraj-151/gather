"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOrg } from "@/lib/auth";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, { message: "URL slug must be at least 3 characters" })
  .max(80, { message: "URL slug must be 80 characters or fewer" })
  .regex(SLUG_REGEX, {
    message: "Use lowercase letters, numbers, and hyphens only (no leading/trailing hyphens)",
  });

const statusSchema = z.enum(["draft", "published", "closed", "cancelled"]);

export async function checkEventSlug(eventId, rawSlug) {
  const { supabase } = await requireOrg();
  const parsed = slugSchema.safeParse(rawSlug);
  if (!parsed.success) {
    return { available: false, reason: parsed.error.issues[0]?.message ?? "Invalid URL slug" };
  }

  const slug = parsed.data;
  const { data: existing, error } = await supabase
    .from("events")
    .select("id")
    .eq("slug", slug)
    .neq("id", eventId)
    .maybeSingle();

  if (error) {
    return { available: false, reason: "Couldn't verify availability right now." };
  }

  if (existing) {
    return { available: false, reason: "Already taken" };
  }

  return { available: true, slug };
}

export async function updateEventSlug(eventId, rawSlug) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { error: "Your organization is deactivated, so changes can't be saved." };
  }

  const parsed = slugSchema.safeParse(rawSlug);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid URL slug." };
  }

  const slug = parsed.data;

  const { data: updated, error } = await supabase
    .from("events")
    .update({ slug })
    .eq("id", eventId)
    .eq("org_id", user.id)
    .select("id, slug")
    .maybeSingle();

  if (error) {
    if (error.code === "23505") {
      return { error: "That URL slug is already taken. Try another one." };
    }
    console.error("[updateEventSlug] failed:", error.code, error.message);
    return { error: "We couldn't update the URL slug. Please try again." };
  }

  if (!updated) {
    return { error: "Event not found." };
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/publish`);
  return { slug: updated.slug };
}

export async function setEventStatus(eventId, rawStatus) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { error: "Your organization is deactivated, so event status can't be changed." };
  }

  const parsed = statusSchema.safeParse(rawStatus);
  if (!parsed.success) {
    return { error: "Invalid event status." };
  }

  const nextStatus = parsed.data;

  // Confirm ownership and load readiness prerequisites
  const [{ data: event }, { count: ticketCount }] = await Promise.all([
    supabase
      .from("events")
      .select("id, slug, is_taken_down, status")
      .eq("id", eventId)
      .eq("org_id", user.id)
      .maybeSingle(),
    supabase
      .from("ticket_categories")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId),
  ]);

  if (!event) {
    return { error: "Event not found." };
  }

  if (event.is_taken_down && nextStatus !== "draft") {
    return { error: "This event was taken down by an admin and cannot be published." };
  }

  if (nextStatus === "published" && (ticketCount ?? 0) === 0) {
    return { error: "Add at least one ticket category before publishing your event." };
  }

  const { error } = await supabase
    .from("events")
    .update({ status: nextStatus })
    .eq("id", eventId)
    .eq("org_id", user.id);

  if (error) {
    console.error("[setEventStatus] failed:", error.code, error.message);
    return { error: "We couldn't update the event status. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/publish`);
  return { status: nextStatus };
}
