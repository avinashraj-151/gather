"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOrg } from "@/lib/auth";
import { validateLogo } from "@/lib/validations/auth";

const phoneRegex = /^\+?[0-9]{10,15}$/;

const orgProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(4, { message: "Organization name must be at least 4 characters" })
    .max(120, { message: "Organization name must be 120 characters or fewer" }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid contact email address" })),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .refine((v) => v === "" || phoneRegex.test(v), {
      message: "Enter a valid phone number (10 to 15 digits)",
    }),
  description: z
    .string()
    .trim()
    .max(500, { message: "Keep the description under 500 characters" })
    .optional()
    .default(""),
});

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters" })
      .max(72, { message: "Password is too long" })
      .regex(/[A-Za-z]/, { message: "Password must contain a letter" })
      .regex(/[0-9]/, { message: "Password must contain a number" }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export async function updateOrganizationProfile(formData) {
  const { supabase, user, org } = await requireOrg();

  if (!org.is_active) {
    return { error: "Your organization is deactivated, so profile changes can't be saved." };
  }

  const parsed = orgProfileSchema.safeParse({
    name: formData.get("name") ?? "",
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    description: formData.get("description") ?? "",
  });

  const logo = formData.get("logo");
  const removeLogo = formData.get("removeLogo") === "true";
  const logoError = validateLogo(logo);

  if (!parsed.success || logoError) {
    const fieldErrors = parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;
    if (logoError) fieldErrors.logo = [logoError];
    const firstMsg =
      logoError ||
      parsed.error?.issues?.[0]?.message ||
      "Check the highlighted fields and try again.";
    return { fieldErrors, error: firstMsg };
  }

  let nextLogoUrl = org.logo_url ?? null;

  if (logo && typeof logo !== "string" && logo.size > 0) {
    const ext = logo.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${user.id}/logo-${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("media")
      .upload(path, logo, { contentType: logo.type, upsert: true });

    if (uploadError) {
      console.error("[updateOrganizationProfile] logo upload failed:", uploadError.message);
      return { error: "We couldn't upload your logo. Please try again." };
    }

    const { data: publicUrl } = supabase.storage.from("media").getPublicUrl(path);
    nextLogoUrl = publicUrl.publicUrl;
  } else if (removeLogo) {
    nextLogoUrl = null;
  }

  const { name, email, phone, description } = parsed.data;

  const { data: updated, error } = await supabase
    .from("organizations")
    .update({
      name,
      email,
      phone,
      description: description || null,
      logo_url: nextLogoUrl,
    })
    .eq("id", user.id)
    .select("id, name, email, phone, description, logo_url, is_active, created_at")
    .single();

  if (error) {
    console.error("[updateOrganizationProfile] update failed:", error.code, error.message);
    return { error: "We couldn't save your organization settings. Please try again." };
  }

  revalidatePath("/", "layout");
  revalidatePath("/dashboard", "layout");
  revalidatePath("/dashboard/settings");
  return { org: updated };
}

export async function updatePassword(raw) {
  const { supabase } = await requireOrg();

  const parsed = passwordSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors = z.flattenError(parsed.error).fieldErrors;
    return {
      fieldErrors,
      error: parsed.error.issues[0]?.message ?? "Check your new password and try again.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    console.error("[updatePassword] failed:", error.code, error.message);
    return { error: error.message || "We couldn't update your password. Please try again." };
  }

  return { ok: true };
}
