"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, signupSchema, validateLogo } from "@/lib/validations/auth";

// All three actions run only on the server. They return
// { fieldErrors?, message? } on failure and redirect on success.

function readForm(formData, keys) {
  return Object.fromEntries(keys.map((key) => [key, formData.get(key) ?? ""]));
}

export async function signup(formData) {
  const parsed = signupSchema.safeParse(
    readForm(formData, ["name", "email", "phone", "password", "description"])
  );
  const logo = formData.get("logo");
  const logoError = validateLogo(logo);

  if (!parsed.success || logoError) {
    const fieldErrors = parsed.success ? {} : z.flattenError(parsed.error).fieldErrors;
    if (logoError) fieldErrors.logo = [logoError];
    return { fieldErrors };
  }

  const { name, email, phone, password, description } = parsed.data;
  const supabase = await createClient();

  // Supabase Auth hashes the password (bcrypt). The name/phone/description
  // in `data` are copied into public.organizations by the on_auth_user_created trigger.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, phone, description } },
  });

  if (error) {
    if (error.code === "user_already_exists") {
      return { fieldErrors: { email: ["An account with this email already exists"] } };
    }
    if (error.code === "weak_password") {
      return { fieldErrors: { password: [error.message] } };
    }
    if (error.code === "email_address_invalid") {
      // Supabase checks that the domain can receive mail (made-up domains fail)
      return { fieldErrors: { email: ["This email address can't receive mail. Use a real email."] } };
    }
    if (error.code === "over_email_send_rate_limit" || error.status === 429) {
      return { message: "Too many signups right now. Please wait a minute and try again." };
    }
    // Unknown problem: log it on the server (visible in the `npm run dev` terminal)
    console.error("[signup] Supabase error:", error.code, error.message);
    return { message: "We couldn't create your account. Please try again." };
  }

  // With "Confirm email" turned on in Supabase there is no session yet.
  if (!data.session) {
    return {
      message: "Check your inbox to confirm your email, then log in.",
      tone: "success",
    };
  }

  // Upload the logo now that we're signed in (storage only allows uploads
  // into a folder named after your own user id). A failed upload doesn't
  // block signup: the logo can be added later from settings.
  if (logo && logo.size > 0) {
    const ext = logo.type.split("/")[1].replace("jpeg", "jpg");
    const path = `${data.user.id}/logo-${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("media")
      .upload(path, logo, { contentType: logo.type, upsert: true });

    if (!uploadError) {
      const { data: publicUrl } = supabase.storage.from("media").getPublicUrl(path);
      await supabase
        .from("organizations")
        .update({ logo_url: publicUrl.publicUrl })
        .eq("id", data.user.id);
    }
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function login(formData) {
  const parsed = loginSchema.safeParse(readForm(formData, ["email", "password"]));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    if (error.code !== "invalid_credentials") console.error("[login] Supabase error:", error.code, error.message);
    // Same message for "no such user" and "wrong password", so we don't
    // reveal which emails have accounts.
    return { message: "Incorrect email or password" };
  }

  // Only follow ?next= if it points inside the dashboard (prevents open redirects).
  const next = String(formData.get("next") ?? "");
  revalidatePath("/", "layout");
  redirect(next.startsWith("/dashboard") ? next : "/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
