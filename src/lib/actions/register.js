"use server";

import { z } from "zod";
import { Resend } from "resend";
import { createClient } from "@/lib/supabase/server";
import { validateAnswer } from "@/lib/form-builder";
import { formatEventDate, formatEventTime } from "@/lib/format";
import { eventPhase } from "@/lib/event-time";

// Visitors register here (no account needed). Everything is checked again on the
// server: the browser's checks are only for quick feedback.
// The insert itself happens inside register_for_event() in Postgres, which also
// locks the event row so two people can't take the last seat at the same time.

const baseSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  ticketId: z.string().uuid({ message: "Choose a ticket" }),
  fullName: z
    .string()
    .trim()
    .min(2, { message: "Enter your full name" })
    .max(120, { message: "Name is too long" }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ message: "Enter a valid email address" })),
  answers: z.record(z.string(), z.unknown()).default({}),
});

// Keeps only answers for real fields, in the right shape for each type.
function cleanAnswers(fields, raw) {
  const answers = {};
  for (const field of fields) {
    const value = raw[field.id];
    if (value === undefined || value === null || value === "") continue;
    const options = Array.isArray(field.options) ? field.options : [];

    switch (field.type) {
      case "checkbox": {
        const picked = (Array.isArray(value) ? value : [value]).map(String).filter((v) => options.includes(v));
        if (picked.length) answers[field.id] = picked;
        break;
      }
      case "dropdown":
      case "radio":
        if (options.includes(String(value))) answers[field.id] = String(value);
        break;
      case "number": {
        const n = Number(value);
        answers[field.id] = Number.isFinite(n) ? n : String(value);
        break;
      }
      default:
        answers[field.id] = String(value).trim().slice(0, 5000);
    }
  }
  return answers;
}

async function sendConfirmationEmail({ to, name, code, event, ticketName, siteUrl }) {
  if (!process.env.RESEND_API_KEY) return false;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const when = `${formatEventDate(event.event_date)}, ${formatEventTime(event.start_time)} – ${formatEventTime(event.end_time)}`;
    const where = event.mode === "online" ? event.online_link || "Online" : event.venue || "Venue to be announced";
    const escape = (text) =>
      String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || "Gather <onboarding@resend.dev>",
      to,
      subject: `You're registered: ${event.name}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#221c1b">
          <p style="font-size:13px;letter-spacing:2px;text-transform:uppercase;color:#d83b18">Registration confirmed</p>
          <h1 style="font-size:26px;margin:4px 0 16px">${escape(event.name)}</h1>
          <p>Hi ${escape(name)}, your spot is saved.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
            <tr><td style="padding:6px 0;color:#6e6563">Registration ID</td><td style="padding:6px 0;font-weight:bold;font-family:monospace">${escape(code)}</td></tr>
            <tr><td style="padding:6px 0;color:#6e6563">Ticket</td><td style="padding:6px 0">${escape(ticketName)}</td></tr>
            <tr><td style="padding:6px 0;color:#6e6563">When</td><td style="padding:6px 0">${escape(when)}</td></tr>
            <tr><td style="padding:6px 0;color:#6e6563">Where</td><td style="padding:6px 0">${escape(where)}</td></tr>
          </table>
          <p style="font-size:13px;color:#6e6563">Show your registration ID at check-in.</p>
          <p><a href="${escape(siteUrl)}/event/${escape(event.slug)}" style="color:#d83b18">View the event page</a></p>
        </div>`,
    });
    if (error) console.error("[register] email failed:", error.message);
    return !error;
  } catch (err) {
    console.error("[register] email failed:", err?.message ?? err);
    return false;
  }
}

export async function registerForEvent(input) {
  const parsed = baseSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  }
  const { slug, ticketId, fullName, email } = parsed.data;
  const supabase = await createClient();

  // Public read (RLS only returns published events).
  const { data: event } = await supabase
    .from("events")
    .select("id, slug, name, event_date, start_time, end_time, mode, venue, online_link, status")
    .eq("slug", slug)
    .maybeSingle();
  if (!event || event.status !== "published") {
    return { error: "Registrations are not open for this event." };
  }
  if (eventPhase(event) === "ended") {
    return { error: "This event has already ended." };
  }

  const [{ data: fields }, { data: ticket }] = await Promise.all([
    supabase.from("form_fields").select("*").eq("event_id", event.id).order("position"),
    supabase.from("ticket_categories").select("id, name").eq("id", ticketId).eq("event_id", event.id).maybeSingle(),
  ]);
  if (!ticket) return { error: "Choose a ticket." };

  const answers = cleanAnswers(fields ?? [], parsed.data.answers);

  // Same rules as the browser. File answers are storage paths here (the browser
  // already checked type and size; Postgres checks the path belongs to this event).
  for (const field of fields ?? []) {
    const value = answers[field.id];
    const message =
      field.type === "file"
        ? field.required && !value
          ? `${field.label} is required`
          : null
        : validateAnswer(field, value);
    if (message) return { error: message, field: field.id };
  }

  // The first phone question also fills the phone column (handy for search and CSV).
  const phoneField = (fields ?? []).find((f) => f.type === "phone");
  const phone = phoneField ? (answers[phoneField.id] ?? null) : null;

  const { data: code, error } = await supabase.rpc("register_for_event", {
    p_slug: slug,
    p_ticket_category_id: ticketId,
    p_full_name: fullName,
    p_email: email,
    p_phone: phone,
    p_answers: answers,
  });

  if (error) {
    // P0001 = a message we raised on purpose in register_for_event (sold out, closed, duplicate email…)
    if (error.code === "P0001") {
      // Point the visitor at the email box when that's the problem.
      const field = /email/i.test(error.message) ? "email" : undefined;
      return { error: error.message, field };
    }
    console.error("[register] rpc failed:", error.code, error.message);
    return { error: "We couldn't complete your registration. Please try again." };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const emailSent = await sendConfirmationEmail({
    to: email,
    name: fullName,
    code,
    event,
    ticketName: ticket.name,
    siteUrl,
  });

  return {
    ok: true,
    code,
    fullName,
    email,
    ticketName: ticket.name,
    emailSent,
    // Only people who registered see the meeting link.
    onlineLink: event.mode === "online" ? event.online_link : null,
  };
}
