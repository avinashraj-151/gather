"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOrg } from "@/lib/auth";
import { cleanRules } from "@/lib/form-builder";

const FIELD_TYPE_ENUM = z.enum([
  "short_text",
  "long_text",
  "email",
  "phone",
  "number",
  "dropdown",
  "radio",
  "checkbox",
  "date",
  "file",
]);

const count = z.number().int().min(0).max(5000);
const rulesSchema = z
  .object({
    minLength: count.optional(),
    maxLength: count.min(1).optional(),
    min: z.number().finite().optional(),
    max: z.number().finite().optional(),
    fileTypes: z.array(z.enum(["image", "pdf", "doc"])).max(3).optional(),
    maxSizeMb: z.number().min(1).max(10).optional(),
  })
  .strict()
  .refine((r) => r.minLength == null || r.maxLength == null || r.minLength <= r.maxLength, {
    message: "Minimum length can't be bigger than the maximum",
  })
  .refine((r) => r.min == null || r.max == null || r.min <= r.max, {
    message: "Minimum value can't be bigger than the maximum",
  });

const fieldSchema = z.object({
  id: z.string().uuid(),
  label: z
    .string()
    .trim()
    .min(1, { message: "Every field needs a label" })
    .max(100, { message: "Field label is too long (100 characters max)" }),
  type: FIELD_TYPE_ENUM,
  required: z.boolean().default(false),
  placeholder: z.string().trim().max(150).optional().default(""),
  options: z.array(z.string().trim().max(120)).max(30).default([]),
  rules: rulesSchema.default({}),
});

const fieldsArraySchema = z.array(fieldSchema).max(40);

export async function saveFormFields(eventId, rawFields) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { error: "Your organization is deactivated, so changes can't be saved." };
  }

  // Confirm the logged-in org owns this event.
  const { data: event } = await supabase
    .from("events")
    .select("id")
    .eq("id", eventId)
    .eq("org_id", user.id)
    .maybeSingle();

  if (!event) {
    return { error: "Event not found." };
  }

  const parsed = fieldsArraySchema.safeParse(rawFields);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message ?? "Check your form fields and try again.";
    return { error: firstMsg };
  }

  // Clean option lists & validate option-based fields have at least one option.
  const cleaned = [];
  for (let i = 0; i < parsed.data.length; i++) {
    const f = parsed.data[i];
    const needsOptions = f.type === "dropdown" || f.type === "radio" || f.type === "checkbox";
    const opts = needsOptions ? f.options.filter(Boolean) : [];
    if (needsOptions && opts.length === 0) {
      return { error: `"${f.label}" needs at least one option.` };
    }
    if (f.type === "file" && !(f.rules.fileTypes ?? []).length) {
      return { error: `"${f.label}" needs at least one allowed file type.` };
    }
    cleaned.push({
      id: f.id,
      event_id: eventId,
      label: f.label,
      type: f.type,
      required: f.required,
      options: opts,
      placeholder: f.placeholder || null,
      rules: cleanRules(f.type, f.rules),
      position: i,
    });
  }

  // Fetch existing IDs so we only delete removed fields (preserving UUIDs for existing answers).
  const { data: existingRows, error: fetchError } = await supabase
    .from("form_fields")
    .select("id")
    .eq("event_id", eventId);

  if (fetchError) {
    console.error("[saveFormFields] read failed:", fetchError.code, fetchError.message);
    return { error: "We couldn't load existing form fields. Please try again." };
  }

  const keepIds = new Set(cleaned.map((row) => row.id));
  const deleteIds = (existingRows ?? []).map((r) => r.id).filter((id) => !keepIds.has(id));

  if (deleteIds.length > 0) {
    const { error: deleteError } = await supabase
      .from("form_fields")
      .delete()
      .eq("event_id", eventId)
      .in("id", deleteIds);

    if (deleteError) {
      console.error("[saveFormFields] delete failed:", deleteError.code, deleteError.message);
      return { error: "We couldn't remove deleted fields. Please try again." };
    }
  }

  if (cleaned.length > 0) {
    let { error: upsertError } = await supabase.from("form_fields").upsert(cleaned, { onConflict: "id" });

    // Older database without migration 002 (no `rules` column yet): save everything
    // except the rules so organizers aren't blocked. Details go to the server log only.
    const missingRulesColumn =
      upsertError && (["42703", "PGRST204"].includes(upsertError.code) || /rules/.test(upsertError.message ?? ""));
    if (missingRulesColumn) {
      console.warn("[saveFormFields] `rules` column missing. Run supabase/migrations/002_field_rules_and_file_uploads.sql. Saving without rules.");
      if (cleaned.some((row) => row.type === "file")) {
        return { error: "File upload questions aren't available yet. Remove the file question or try again later." };
      }
      ({ error: upsertError } = await supabase
        .from("form_fields")
        .upsert(cleaned.map(({ rules: _rules, ...row }) => row), { onConflict: "id" }));
    }

    if (upsertError) {
      console.error("[saveFormFields] upsert failed:", upsertError.code, upsertError.message);
      return { error: "We couldn't save your form. Please try again in a moment." };
    }
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/form`);
  return { ok: true };
}
