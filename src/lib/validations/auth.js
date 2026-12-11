import { z } from "zod";

// Shared by the browser (instant feedback) and the server actions (the real check).
// Never trust the client: the server runs these same rules again.

const phoneRegex = /^\+?[0-9]{10,15}$/; // digits only after we strip spaces and dashes

// Trim and lowercase first, then check the format, so " Team@Org.com " is accepted.
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: "Enter a valid email address" }));

export const signupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(4, { message: "Organization name must be at least 4 characters" })
    .max(120, { message: "Organization name is too long" }),
  email: emailField,
  phone: z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .refine((value) => phoneRegex.test(value), {
      message: "Enter a valid phone number (10 to 15 digits)",
    }),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters" })
    .max(72, { message: "Password is too long" }) // bcrypt only uses the first 72 bytes
    .regex(/[A-Za-z]/, { message: "Password must contain a letter" })
    .regex(/[0-9]/, { message: "Password must contain a number" }),
  description: z
    .string()
    .trim()
    .max(500, { message: "Keep the description under 500 characters" })
    .optional()
    .default(""),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, { message: "Enter your password" }),
});

// Logo is optional. SVG is not allowed: it can contain scripts.
export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const LOGO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

/** Returns an error message, or null when the file is fine (or absent). */
export function validateLogo(file) {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (!LOGO_TYPES.includes(file.type)) return "Logo must be a PNG, JPG or WebP image";
  if (file.size > LOGO_MAX_BYTES) return "Logo must be 2 MB or smaller";
  return null;
}
