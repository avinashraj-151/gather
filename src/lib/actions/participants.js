"use server";

import { requireOrg } from "@/lib/auth";

// Short-lived download link for a file an attendee uploaded.
// The bucket is private; Storage policies only let the owning organization read it,
// and we also check the event folder belongs to this organization.
export async function getRegistrationFileUrl(path) {
  const { supabase, user } = await requireOrg();
  const eventId = String(path ?? "").split("/")[0];

  const { data: event } = await supabase.from("events").select("id").eq("id", eventId).eq("org_id", user.id).maybeSingle();
  if (!event) return { error: "File not found." };

  const { data, error } = await supabase.storage.from("registration-files").createSignedUrl(path, 60);
  if (error || !data?.signedUrl) {
    console.error("[getRegistrationFileUrl]", error?.message);
    return { error: "Couldn't open this file. Please try again." };
  }
  return { url: data.signedUrl };
}
