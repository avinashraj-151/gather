"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOrg } from "@/lib/auth";

const categorySchema = z.object({
  id: z.string().uuid(),
  name: z
    .string()
    .trim()
    .min(1, { message: "Every ticket category needs a name" })
    .max(60, { message: "Category name must be 60 characters or fewer" }),
  description: z
    .string()
    .trim()
    .max(160, { message: "Description must be 160 characters or fewer" })
    .optional()
    .default(""),
  quantity: z.coerce
    .number()
    .int({ message: "Quantity must be a whole number" })
    .min(1, { message: "Quantity must be at least 1" })
    .max(100000, { message: "Quantity is too large" }),
});

const payloadSchema = z.object({
  categories: z
    .array(categorySchema)
    .min(1, { message: "Add at least one ticket category" })
    .max(20, { message: "You can add up to 20 ticket categories" }),
  maxCapacity: z
    .union([
      z.null(),
      z.coerce
        .number()
        .int({ message: "Maximum registrations must be a whole number" })
        .min(1, { message: "Maximum registrations must be at least 1" })
        .max(1000000, { message: "Maximum registrations is too large" }),
    ])
    .optional()
    .default(null),
  regStart: z.string().datetime({ offset: true }).nullable().optional().default(null),
  regEnd: z.string().datetime({ offset: true }).nullable().optional().default(null),
});

export async function saveTicketsAndCapacity(eventId, rawPayload) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { error: "Your organization is deactivated, so changes can't be saved." };
  }

  // Confirm ownership
  const { data: event } = await supabase
    .from("events")
    .select("id")
    .eq("id", eventId)
    .eq("org_id", user.id)
    .maybeSingle();

  if (!event) {
    return { error: "Event not found." };
  }

  const parsed = payloadSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message ?? "Check your ticket settings and try again.";
    return { error: firstMsg };
  }

  const { categories, maxCapacity, regStart, regEnd } = parsed.data;

  // Validate registration window order (matches Postgres check constraint reg_end > reg_start)
  if (regStart && regEnd && new Date(regEnd).getTime() <= new Date(regStart).getTime()) {
    return { error: "Registration closing time must be after the opening time." };
  }

  // Check existing categories & current registration counts so we never break FK constraints
  // or drop quantity below already-registered attendees.
  const [{ data: existingRows, error: fetchError }, { data: seatCounts }] = await Promise.all([
    supabase.from("ticket_categories").select("id, name").eq("event_id", eventId),
    supabase.rpc("event_seat_counts", { p_event_id: eventId }),
  ]);

  if (fetchError) {
    console.error("[saveTicketsAndCapacity] read failed:", fetchError.code, fetchError.message);
    return { error: "We couldn't load existing ticket categories. Please try again." };
  }

  const registeredById = new Map(
    (seatCounts ?? []).map((row) => [row.ticket_category_id, Number(row.registered) || 0])
  );

  for (const cat of categories) {
    const regCount = registeredById.get(cat.id) ?? 0;
    if (cat.quantity < regCount) {
      return {
        error: `"${cat.name}" already has ${regCount} registered ${regCount === 1 ? "attendee" : "attendees"}. Quantity cannot be lower than ${regCount}.`,
      };
    }
  }

  const keepIds = new Set(categories.map((c) => c.id));
  const deleteIds = (existingRows ?? []).map((r) => r.id).filter((id) => !keepIds.has(id));

  for (const delId of deleteIds) {
    const regCount = registeredById.get(delId) ?? 0;
    if (regCount > 0) {
      const existing = existingRows?.find((r) => r.id === delId);
      return {
        error: `"${existing?.name ?? "This category"}" already has ${regCount} registrations and cannot be deleted.`,
      };
    }
  }

  // 1. Update event-level capacity & registration window
  const { error: eventError } = await supabase
    .from("events")
    .update({
      max_capacity: maxCapacity,
      reg_start: regStart,
      reg_end: regEnd,
    })
    .eq("id", eventId)
    .eq("org_id", user.id);

  if (eventError) {
    console.error("[saveTicketsAndCapacity] event update failed:", eventError.code, eventError.message);
    return { error: "We couldn't save capacity or registration dates. Please try again." };
  }

  // 2. Delete removed categories (safe: confirmed 0 registrations above)
  if (deleteIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("ticket_categories")
      .delete()
      .eq("event_id", eventId)
      .in("id", deleteIds);

    if (deleteError) {
      console.error("[saveTicketsAndCapacity] delete failed:", deleteError.code, deleteError.message);
      return { error: "Could not remove a deleted ticket category. Please try again." };
    }
  }

  // 3. Upsert categories preserving UUIDs and ordering
  const rows = categories.map((c, index) => ({
    id: c.id,
    event_id: eventId,
    name: c.name,
    description: c.description || null,
    quantity: c.quantity,
    position: index,
  }));

  const { error: upsertError } = await supabase
    .from("ticket_categories")
    .upsert(rows, { onConflict: "id" });

  if (upsertError) {
    console.error("[saveTicketsAndCapacity] upsert failed:", upsertError.code, upsertError.message);
    return { error: "We couldn't save your ticket categories. Please try again." };
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/tickets`);
  return { savedAt: new Date().toISOString() };
}
