"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOrg } from "@/lib/auth";
import { validateEventImage } from "@/lib/validations/event";

const sectionSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(["hero", "about", "schedule", "speakers", "sponsors", "venue", "faqs", "contact"]),
  label: z.string().min(1).max(100),
  locked: z.boolean().optional(),
  hidden: z.boolean().optional(), // hidden sections stay in the builder but are not shown on the public page
  data: z.record(z.string(), z.unknown()),
});

const pageConfigSchema = z.object({
  template: z.enum(["editorial", "modern", "minimal"]),
  theme: z.object({
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    font: z.enum(["geist", "jakarta", "serif"]),
  }),
  sections: z.array(sectionSchema).min(1).max(20),
});

export async function savePageConfig(eventId, rawConfig) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { error: "Your organization is deactivated, so changes can't be saved." };
  }

  const parsed = pageConfigSchema.safeParse(rawConfig);
  if (!parsed.success) {
    return { error: "Some page settings are invalid. Please review and try again." };
  }

  const { error } = await supabase
    .from("events")
    .update({ page_config: parsed.data })
    .eq("id", eventId)
    .eq("org_id", user.id);

  if (error) {
    console.error("[savePageConfig] failed:", error.code, error.message);
    return { error: "We couldn't save your landing page. Please try again." };
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  revalidatePath(`/dashboard/events/${eventId}/builder`);
  return { ok: true };
}

export async function uploadSectionImage(formData) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { error: "Your organization is deactivated, so images can't be uploaded." };
  }

  const file = formData.get("file");
  const eventId = String(formData.get("eventId") ?? "").trim();
  const imageError = validateEventImage(file, "banner");
  if (imageError) {
    return { error: imageError };
  }

  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const folder = eventId ? `${user.id}/events/${eventId}` : `${user.id}/events`;
  const path = `${folder}/${randomUUID()}-section.${ext}`;

  const { error } = await supabase.storage
    .from("media")
    .upload(path, file, { contentType: file.type });

  if (error) {
    console.error("[uploadSectionImage] failed:", error.message);
    return { error: "Image upload failed. Please try again." };
  }

  const { data } = supabase.storage.from("media").getPublicUrl(path);
  return { url: data.publicUrl };
}
