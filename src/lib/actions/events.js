"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOrg } from "@/lib/auth";
import { slugify } from "@/lib/slug";
import { eventSchema, eventUpdateSchema, validateEventImage } from "@/lib/validations/event";

const FIELDS = [
  "name", "category", "description", "event_date", "start_time", "end_time",
  "mode", "venue", "online_link", "organizer_name", "contact_email", "contact_phone",
];

// Uploads one image into the logged-in organization's own storage folder and
// returns its public URL and storage path.
async function uploadImage(supabase, userId, file, kind) {
  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${userId}/events/${randomUUID()}-${kind}.${ext}`;
  const { error } = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
  if (error) throw error;
  const { data } = supabase.storage.from("media").getPublicUrl(path);
  return { url: data.publicUrl, path };
}

// Creates a draft event for the logged-in organization.
// Returns { fieldErrors?, message? } on failure; redirects on success.
export async function createEvent(formData) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { message: "Your organization is deactivated, so it can't create events." };
  }

  const parsed = eventSchema.safeParse(
    Object.fromEntries(FIELDS.map((key) => [key, formData.get(key) ?? ""]))
  );
  const banner = formData.get("banner");
  const logo = formData.get("logo");
  const bannerError = validateEventImage(banner, "banner");
  const logoError = validateEventImage(logo, "logo");

  if (!parsed.success || bannerError || logoError) {
    const fieldErrors = parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;
    if (bannerError) fieldErrors.banner = [bannerError];
    if (logoError) fieldErrors.logo = [logoError];
    return { fieldErrors };
  }

  const data = parsed.data;
  // "Save draft" goes back to the events list; "Save & continue" opens the event's next-steps page.
  const intent = formData.get("intent") === "draft" ? "draft" : "continue";
  const uploaded = [];
  let redirectTo;

  try {
    const bannerUpload = await uploadImage(supabase, user.id, banner, "banner");
    const logoUpload = await uploadImage(supabase, user.id, logo, "logo");
    uploaded.push(bannerUpload.path, logoUpload.path);

    // Only the field that matches the mode is kept.
    const row = {
      org_id: user.id,
      name: data.name,
      description: data.description || null,
      category: data.category,
      event_date: data.event_date,
      start_time: data.start_time,
      end_time: data.end_time,
      mode: data.mode,
      venue: data.mode === "offline" ? data.venue : null,
      online_link: data.mode === "online" ? data.online_link : null,
      organizer_name: data.organizer_name,
      contact_email: data.contact_email,
      contact_phone: data.contact_phone || null,
      banner_url: bannerUpload.url,
      logo_url: logoUpload.url,
      status: "draft",
    };

    // The slug must be unique across all events. Try the readable one first and, if
    // another event already has it (Postgres error 23505), add a short random suffix.
    // Retrying the insert (instead of checking first) is safe even when two people
    // create events with the same name at the same moment.
    const base = slugify(data.name);
    let created = null;
    for (let attempt = 0; attempt < 5 && !created; attempt++) {
      const slug = attempt === 0 ? base : `${base}-${randomUUID().slice(0, 4)}`;
      const { data: inserted, error } = await supabase
        .from("events")
        .insert({ ...row, slug })
        .select("id")
        .single();
      if (!error) created = inserted;
      else if (error.code !== "23505") throw error;
    }
    if (!created) throw new Error("Could not find a free slug");

    revalidatePath("/dashboard", "layout");
    redirectTo =
      intent === "draft" ? "/dashboard/events" : `/dashboard/events/${created.id}/builder`;
  } catch (error) {
    // Don't leave orphaned images behind when the event row wasn't saved.
    const paths = uploaded.filter(Boolean);
    if (paths.length) await supabase.storage.from("media").remove(paths);
    console.error("[createEvent] failed:", error?.code, error?.message ?? error);
    return { message: "We couldn't create the event. Please try again." };
  }

  redirect(redirectTo);
}

// A file field counts as "provided" only when a real file was chosen.
const hasFile = (value) => value && typeof value !== "string" && value.size > 0;

// Edits an existing event's details. Banner and logo are optional here:
// a new file replaces the image, no file keeps it. (Old image files are kept,
// because the landing page may still show them, e.g. as the hero image.)
// Returns { fieldErrors?, message? } on failure; redirects to the event page on success.
export async function updateEvent(eventId, formData) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { message: "Your organization is deactivated, so it can't edit events." };
  }

  // Ownership check first (RLS also enforces it, this gives a clear message).
  const { data: existing } = await supabase
    .from("events")
    .select("id")
    .eq("id", eventId)
    .eq("org_id", user.id)
    .maybeSingle();
  if (!existing) return { message: "Event not found." };

  const parsed = eventUpdateSchema.safeParse(
    Object.fromEntries(FIELDS.map((key) => [key, formData.get(key) ?? ""]))
  );
  const banner = formData.get("banner");
  const logo = formData.get("logo");
  const bannerError = hasFile(banner) ? validateEventImage(banner, "banner") : null;
  const logoError = hasFile(logo) ? validateEventImage(logo, "logo") : null;

  if (!parsed.success || bannerError || logoError) {
    const fieldErrors = parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;
    if (bannerError) fieldErrors.banner = [bannerError];
    if (logoError) fieldErrors.logo = [logoError];
    return { fieldErrors };
  }

  const data = parsed.data;
  const uploaded = [];

  try {
    const bannerUpload = hasFile(banner) ? await uploadImage(supabase, user.id, banner, "banner") : null;
    if (bannerUpload) uploaded.push(bannerUpload.path);
    const logoUpload = hasFile(logo) ? await uploadImage(supabase, user.id, logo, "logo") : null;
    if (logoUpload) uploaded.push(logoUpload.path);

    const { error } = await supabase
      .from("events")
      .update({
        name: data.name,
        description: data.description || null,
        category: data.category,
        event_date: data.event_date,
        start_time: data.start_time,
        end_time: data.end_time,
        mode: data.mode,
        venue: data.mode === "offline" ? data.venue : null,
        online_link: data.mode === "online" ? data.online_link : null,
        organizer_name: data.organizer_name,
        contact_email: data.contact_email,
        contact_phone: data.contact_phone || null,
        ...(bannerUpload && { banner_url: bannerUpload.url }),
        ...(logoUpload && { logo_url: logoUpload.url }),
      })
      .eq("id", eventId)
      .eq("org_id", user.id);
    if (error) throw error;

  } catch (error) {
    if (uploaded.length) await supabase.storage.from("media").remove(uploaded);
    console.error("[updateEvent] failed:", error?.code, error?.message ?? error);
    return { message: "We couldn't save your changes. Please try again." };
  }

  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/events/${eventId}`);
}

export async function deleteEvent(eventId) {
  const { supabase, user } = await requireOrg();

  const { error } = await supabase
    .from("events")
    .delete()
    .eq("id", eventId)
    .eq("org_id", user.id);

  if (error) {
    console.error("[deleteEvent] failed:", error.code, error.message);
    return { error: "We couldn't delete this event. Please try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/events");
  redirect("/dashboard/events");
}
