# Gather

A no-code platform where organizations create events, design a landing page for each one, collect registrations with seat limits, and manage participants from a dashboard.

Built for the Addon Shareware Private Limited take-home assignment.

- **Live demo:** https://gather-orcin.vercel.app

## Contents

- [Demo flow](#demo-flow)
- [Tech stack](#tech-stack-and-why)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Test credentials](#test-credentials)
- [Database schema](#database-schema)
- [Security model](#security-model)
- [Features](#features)
- [Known issues](#known-issues)
- [Assumptions](#assumptions)
- [Project structure](#project-structure)
- [Deploying to Vercel](#deploying-to-vercel)

## Demo flow

1. **Sign up** as an organization (name, email, phone, logo).
2. **Create an event**: details, date and time, venue or online link, banner and logo.
3. **Design the landing page**: pick a template, theme colour and font, then add, reorder or hide sections (hero, about, speakers, schedule, venue, sponsors, FAQs, contact). The preview supports desktop, tablet and mobile, with undo and redo.
4. **Build the registration form**: name and email are always asked. Add custom questions of any type, with rules such as min/max length, number range and file upload.
5. **Set tickets and capacity**: ticket categories with seat counts, an optional event-wide cap, and a registration window.
6. **Publish**: choose the URL slug, then share it with a QR code and share links.
7. **Register as a visitor** at `/event/<slug>/register`. Seat counts update live. The visitor gets a confirmation with a QR ticket and an email.
8. **See participants**: search, filter by ticket, sort, view each person's answers and uploaded files, and export to CSV.

## Tech stack (and why)

| Layer | Choice | Why |
|---|---|---|
| Frontend + API | Next.js 16 (App Router, JavaScript) | Pages and server code live in one project. `/event/[slug]` routes, Server Actions and route handlers are built in. One-click Vercel deploy. |
| UI | shadcn/ui + Tailwind CSS v4 | Accessible components that live in the repo, so they're easy to customize. |
| Forms | react-hook-form + Zod | The same Zod schema validates in the browser and again on the server. |
| Database | Supabase (PostgreSQL) | The data is relational (organization → events → tickets / form fields → registrations), so foreign keys and constraints fit. Row Level Security enforces access control inside the database. |
| Auth | Supabase Auth | Passwords are hashed with bcrypt. Sessions live in HTTP-only cookies via `@supabase/ssr`. |
| File storage | Supabase Storage | A public `media` bucket for logos, banners and speaker photos, and a private `registration-files` bucket for attendee uploads. |
| Email | Resend | Simple API with a free sandbox sender. |
| Extras | sonner (toasts), qrcode.react (QR tickets), lucide-react (icons) | |

## Run locally

**Requirements:** Node.js 20+ and a free Supabase project.

1. **Create the database.** In Supabase, open **SQL Editor** and run these files in order:
   1. `supabase/schema.sql` (tables, RLS policies, functions, storage bucket)
   2. `supabase/grants.sql` (table privileges for the API roles)
   3. `supabase/migrations/002_field_rules_and_file_uploads.sql` (form rules, file-upload questions, private uploads bucket)
   4. `supabase/migrations/003_no_registration_after_event_ends.sql` (blocks registrations once an event has ended)

   All of them are safe to run more than once.
2. **For the demo**, go to **Authentication → Sign In / Providers → Email** and turn off **Confirm email**, so new organizations can log in straight away.
3. **Set environment variables:** run `cp .env.example .env.local` and fill in the values (see below).
4. **Install and start:**

   ```bash
   npm install
   npm run dev
   ```

5. Open http://localhost:3000

Other scripts: `npm run lint` and `npm run build`.

## Environment variables

Copy `.env.example` to `.env.local`. **Never commit `.env.local`.** `.gitignore` already excludes it.

| Variable | Where to find it | Required |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | Yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys (publishable key; safe in the browser because RLS protects the data) | Yes |
| `RESEND_API_KEY` | resend.com → API Keys. Server-only. | No. Without it, registration still works and the attendee sees their ID and QR on screen. |
| `EMAIL_FROM` | Sender, e.g. `Gather <onboarding@resend.dev>` | No |
| `NEXT_PUBLIC_SITE_URL` | Base URL used in email links, e.g. `http://localhost:3000` | Yes |

## Test credentials

| Role | Email | Password |
|---|---|---|
| Organization (demo) | `_fill in_` | `_fill in_` |

- **Published demo event:** https://gather-orcin.vercel.app/event/qa-hack-night-2027 (register at `/event/qa-hack-night-2027/register`)
- Visitors don't need an account to register.

## Database schema

Source of truth: [`supabase/schema.sql`](supabase/schema.sql) plus [`supabase/migrations/002_field_rules_and_file_uploads.sql`](supabase/migrations/002_field_rules_and_file_uploads.sql).

```mermaid
erDiagram
    AUTH_USERS ||--|| ORGANIZATIONS : "id = id (created by trigger on signup)"
    AUTH_USERS ||--o| PLATFORM_ADMINS : "can be"
    ORGANIZATIONS ||--o{ EVENTS : owns
    EVENTS ||--o{ TICKET_CATEGORIES : has
    EVENTS ||--o{ FORM_FIELDS : asks
    EVENTS ||--o{ REGISTRATIONS : receives
    TICKET_CATEGORIES ||--o{ REGISTRATIONS : "booked as"

    ORGANIZATIONS {
        uuid id PK "= auth.users.id"
        text name
        text email
        text phone
        text logo_url
        text description
        boolean is_active "admin only"
        timestamptz created_at
    }
    EVENTS {
        uuid id PK
        uuid org_id FK
        text slug UK "url-safe"
        text name
        text description
        text category
        date event_date
        time start_time
        time end_time
        event_mode mode "offline | online"
        text venue
        text online_link
        text organizer_name
        text banner_url
        text logo_url
        event_status status "draft | published | closed | cancelled"
        int max_capacity "null = no cap"
        timestamptz reg_start
        timestamptz reg_end
        jsonb page_config "landing page: template, theme, sections"
        boolean is_taken_down "admin only"
    }
    TICKET_CATEGORIES {
        uuid id PK
        uuid event_id FK
        text name
        text description
        int quantity "seats"
        int position
    }
    FORM_FIELDS {
        uuid id PK
        uuid event_id FK
        text label
        field_type type "short_text, long_text, email, phone, number, dropdown, radio, checkbox, date, file"
        boolean required
        jsonb options
        jsonb rules "minLength, maxLength, min, max, fileTypes, maxSizeMb"
        text placeholder
        int position
    }
    REGISTRATIONS {
        uuid id PK
        text reg_code UK "e.g. GTH-7F3A9C21"
        uuid event_id FK
        uuid ticket_category_id FK
        text full_name
        text email "unique per event"
        text phone
        jsonb answers "form_field_id to value"
        timestamptz created_at
    }
    PLATFORM_ADMINS {
        uuid user_id PK
    }
```

**Design decisions**

- **An organization's id is its auth user id.** A trigger creates the `organizations` row on signup, and RLS policies simply check `org_id = auth.uid()`.
- **The landing page is stored as `jsonb` (`page_config`).** Sections are flexible (different shapes per type) and are always loaded together with the event, so separate tables would add joins without adding value.
- **Answers are stored as `jsonb` keyed by `form_field_id`.** Every event has different questions. Name, email and phone are real columns so search, uniqueness and CSV export stay simple.
- **`unique (event_id, email)`** stops duplicate registrations at the database level.
- **`ticket_category_id … on delete restrict`**: a ticket type that already has registrations can't be deleted by accident.
- Indexes on every foreign key, plus `(event_id, created_at desc)` for the participants list.

## Security model

- **Every table has RLS on.** Policies check `org_id = auth.uid()`. Org A can't read or change Org B's events, tickets, form fields or registrations, even by calling the API directly with the public key.
- **Visitors can't insert registrations directly.** There is no insert policy on `registrations`. Registration goes through the `register_for_event()` Postgres function (SECURITY DEFINER). In one transaction it locks the event row, checks the event is public and the registration window is open, checks seat limits per ticket category and per event, and validates required fields and rules (length, number range, file path). Two people can't take the last seat at the same moment.
- **Visitors see only published events.** `is_public_event()` hides drafts, taken-down events and events of deactivated organizations.
- **No registrations after an event ends.** The public page closes the form at the event's end time (IST), the server action checks it again, and a database trigger (migration 003) rejects any late insert.
- **Live seat counts** come from `event_seat_counts()`, which returns numbers only, never names or emails.
- **Attendee uploads are private.** Files go to the `registration-files` bucket, can only be uploaded into a published event's folder that has a file question, and only the event owner can read them, through 60-second signed URLs.
- **Server-side validation of everything.** Every Server Action re-validates input with Zod and re-checks ownership, even though the UI validated it already.
- **Admin-only columns.** Only a platform admin can change `organizations.is_active` and `events.is_taken_down`, enforced by triggers.
- **No internal errors reach users.** Database and server errors are logged on the server, and users see a friendly toast.
- **CSV injection guard.** Exported cells that start with `=`, `+`, `-` or `@` are escaped, while plain phone numbers are kept as they are.
- **No secrets in the repo.** Only `.env.example` is committed. The Resend key is server-only.

## Features

### Completed

| Module | What's included |
|---|---|
| Organization auth | Sign up with logo upload, log in, log out, protected dashboard routes (`src/proxy.js`), settings (edit profile and logo, change password) |
| Dashboard | Home overview, events list with status badges, per-event overview with next steps |
| Event creation | Multi-step wizard: details, date and time, offline/online, venue, organizer contacts, banner and logo upload, edit and delete events |
| Landing page builder | Templates, theme colour and fonts, sections (hero with highlights, about, speakers with photos, schedule, venue, sponsors with logos and links, FAQs, contact), drag reorder, hide/show, undo/redo, desktop/tablet/mobile preview |
| Registration form builder | 10 field types, required toggle, options editor (paste a list, drag reorder, duplicate warnings), validation rules (min/max length, number range), file-upload questions (file types and size limit), presets, duplicate/delete shortcuts, live preview |
| Tickets and capacity | Multiple ticket categories with seat counts, event-wide cap, allocation bar, registration open/close window |
| Publish | Slug editor, publish/unpublish/close, QR code (downloadable PNG), share to WhatsApp, X, LinkedIn and email |
| Public event page | Landing page at `/event/<slug>` with a live seats band and countdown, SEO metadata, friendly 404 |
| Registration | Checkout-style page at `/event/<slug>/register`: live seat counts (every 10s), ticket choice, custom questions, file upload, confirmation ticket with QR code, Add to Google Calendar, print, confirmation email via Resend |
| Participants | Stats, 14-day registrations chart, breakdown by ticket, search, filter by event and ticket, sort, pagination, detail drawer with answers and file links, CSV export |

### Skipped

- **Admin panel (bonus module).** Not built in the UI. The database is ready for it: the `platform_admins` table, the `is_admin()` helper, admin RLS policies, and the guarded `is_active` / `is_taken_down` columns.
- **Paid tickets.** All tickets are free (see Assumptions).

## Known issues

- **Resend sandbox sender:** with `onboarding@resend.dev`, Resend only delivers to the email address of the Resend account owner. Other attendees still get their ID and QR on screen. A verified domain fixes this.
- **Migration 002 is required** for validation rules and file-upload questions. If it hasn't been run, forms without file questions still save, and the server log explains what to run.
- **Email confirmation is turned off** in Supabase for the demo, so organizations can log in right after signing up.
- **Seat counts update by polling** (every 10 seconds and when the tab regains focus), not over websockets. The final seat check always happens inside the database, so overbooking is impossible either way.

## Assumptions

- One registration per email per event.
- Registrations are free, so there's no payment step.
- Event times are in IST (Asia/Kolkata). An event counts as "ended" once its date + end time in IST has passed: it moves to Past events, shows an "Ended" badge, and stops taking registrations. An event can't span midnight (end time must be after start time).
- An organization is one login (no team members or roles).
- `cacheComponents` is turned off in `next.config.mjs`. Almost every page reads the auth cookie, and the classic dynamic rendering model keeps that simple.

## Project structure

```
src/
  app/
    (auth)/              login and signup pages
    dashboard/           organization dashboard (events, builder, form, tickets, publish, participants, settings)
    dashboard/participants/export/route.js   CSV download
    event/[slug]/        public landing page, register page, not-found
    page.js              marketing home page
  components/
    page-builder/        landing page builder and the shared page renderer
    form-builder/        registration form builder
    tickets/             tickets and capacity builder
    publish/             publish studio (slug, QR, share)
    public/              public event page parts and the registration form
    participants/        participants dashboard
    ui/                  shadcn/ui components
  lib/
    actions/             Server Actions (every mutation, validated with Zod)
    supabase/            browser, server and proxy Supabase clients
    validations/         shared Zod schemas
  proxy.js               route protection (Next.js 16 name for middleware)
supabase/
  schema.sql             tables, RLS, functions, storage
  grants.sql             role privileges
  migrations/            later changes
```

## Deploying to Vercel

1. Push the repo to GitHub.
2. In Vercel, **Add New → Project** and import the repo. The framework is detected as Next.js.
3. Add the environment variables from the table above. Set `NEXT_PUBLIC_SITE_URL` to your Vercel URL.
4. Deploy.
5. In Supabase, go to **Authentication → URL Configuration** and add the Vercel URL as the Site URL and to the redirect URLs.
