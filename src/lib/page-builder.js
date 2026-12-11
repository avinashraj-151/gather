// Shared data schema, templates, palettes, and defaults for the Event Landing Page Builder.
// Persisted as JSON in `public.events.page_config`.

export const TEMPLATES = [
  { id: "editorial", label: "Editorial", description: "Split hero with warm serif display type" },
  { id: "modern", label: "Modern", description: "Full-bleed cover banner with bold headings" },
  { id: "minimal", label: "Minimal", description: "Centered typographic layout with clean spacing" },
];

export const ACCENT_SWATCHES = [
  { id: "sand", label: "Warm Sand", value: "#efe7de", darkText: true },
  { id: "espresso", label: "Espresso", value: "#221c1b", darkText: false },
  { id: "vermilion", label: "Vermilion", value: "#d83b18", darkText: false },
  { id: "forest", label: "Forest", value: "#1f5e43", darkText: false },
  { id: "cobalt", label: "Cobalt", value: "#2b4cd8", darkText: false },
];

export const FONT_OPTIONS = [
  { id: "geist", label: "Geist", bodyClass: "font-sans", headingClass: "font-display" },
  { id: "jakarta", label: "Plus Jakarta Sans", bodyClass: "font-sans", headingClass: "font-heading" },
  { id: "serif", label: "Instrument Serif", bodyClass: "font-sans", headingClass: "font-display" },
];

export const BACKGROUND_OPTIONS = [
  { value: "#f5f4f3", label: "Warm paper", dark: false },
  { value: "#ffffff", label: "Pure white", dark: false },
  { value: "#f3eeea", label: "Soft linen", dark: false },
  { value: "#1c1716", label: "Dark espresso", dark: true },
];

export const SECTION_CATALOG = [
  { type: "hero", label: "Hero", shortLabel: "Hero", locked: true },
  { type: "about", label: "About the event", shortLabel: "About" },
  { type: "schedule", label: "Schedule", shortLabel: "Schedule" },
  { type: "speakers", label: "Speakers / Guests", shortLabel: "Speakers" },
  { type: "sponsors", label: "Sponsors", shortLabel: "Sponsors" },
  { type: "venue", label: "Venue details", shortLabel: "Venue" },
  { type: "faqs", label: "FAQs", shortLabel: "FAQs" },
  { type: "contact", label: "Contact information", shortLabel: "Contact" },
];

// "HH:MM" that is `minutes` after the event's start time (default 10:00), capped at 23:59.
function at(event, minutes) {
  const [h, m] = String(event?.start_time || "10:00").slice(0, 5).split(":").map(Number);
  const total = Math.min(23 * 60 + 59, (h || 0) * 60 + (m || 0) + minutes);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function createSection(type, event = {}) {
  const uid = `${type}-${Math.random().toString(36).slice(2, 7)}`;
  const meta = SECTION_CATALOG.find((s) => s.type === type) ?? {
    type,
    label: "Section",
    shortLabel: "Section",
  };

  switch (type) {
    case "hero":
      return {
        id: "hero",
        type: "hero",
        label: meta.label,
        locked: true,
        data: {
          eyebrow: (event.category || "Event").toUpperCase(),
          heading: event.name || "Your Event Name",
          subheading:
            event.description ||
            "An afternoon of ideas, hands-on sessions, and meaningful conversations.",
          ctaLabel: "Register for free",
          imageUrl: event.banner_url || "",
        },
      };
    case "about":
      return {
        id: uid,
        type: "about",
        label: meta.label,
        data: {
          heading: "Good people. Fresh perspectives.",
          description:
            event.description ||
            "Join a welcoming community of builders and makers for practical talks, live demos, and shared ideas.",
          highlights: ["Inspiring talks", "Hands-on sessions", "New connections"],
          imageUrl: "",
        },
      };
    case "schedule":
      return {
        id: uid,
        type: "schedule",
        label: meta.label,
        data: {
          heading: "The schedule, at a glance.",
          // Starter times follow the event's own start time (e.g. 18:00 → 18:00, 18:30, 20:00).
          items: [
            { time: at(event, 0), endTime: at(event, 30), title: "Welcome & check-in", note: "Doors open, badges & networking" },
            { time: at(event, 30), endTime: at(event, 90), title: "Opening keynote", note: "Ideas worth sharing" },
            { time: at(event, 120), endTime: at(event, 210), title: "Hands-on session", note: "Interactive workshop with speakers" },
          ],
        },
      };
    case "speakers":
      return {
        id: uid,
        type: "speakers",
        label: meta.label,
        data: {
          eyebrow: "The people behind the ideas",
          heading: "Fresh perspectives. Real conversations.",
          subtitle: "Meet the people bringing experience, curiosity, and good questions to the room.",
          items: [
            {
              name: "Ananya Nair",
              role: "Design Lead",
              bio: "Building thoughtful products and communities.",
              imageUrl: "",
              profileUrl: "",
            },
            {
              name: "Kabir Verma",
              role: "Founder",
              bio: "Turning good ideas into memorable gatherings.",
              imageUrl: "",
              profileUrl: "",
            },
          ],
        },
      };
    case "sponsors":
      return {
        id: uid,
        type: "sponsors",
        label: meta.label,
        data: {
          heading: "Made possible together",
          items: [
            { name: "Studio North", tier: "Lead partner" },
            { name: "Craft & Co.", tier: "Community partner" },
            { name: "Brew Works", tier: "Refreshments" },
          ],
        },
      };
    case "venue":
      return {
        id: uid,
        type: "venue",
        label: meta.label,
        data: {
          heading: event.mode === "online" ? "Join from anywhere." : "A good place to come together.",
          address:
            event.mode === "online"
              ? event.online_link || "Online link shared upon registration"
              : event.venue || "Venue details coming soon",
          notes:
            event.mode === "online"
              ? "Your meeting link will also be included in your confirmation email."
              : "Doors open 30 minutes before the event.",
          imageUrl: "",
        },
      };
    case "faqs":
      return {
        id: uid,
        type: "faqs",
        label: meta.label,
        data: {
          heading: "Questions, answered",
          items: [
            {
              question: "Is registration free?",
              answer: "Yes — every ticket is free. Just pick a pass and save your seat.",
            },
            {
              question: "Do I need an account to register?",
              answer: "No account required. You'll receive your registration ID and QR pass by email.",
            },
          ],
        },
      };
    case "contact":
      return {
        id: uid,
        type: "contact",
        label: meta.label,
        data: {
          heading: "Have a question? Get in touch.",
          organizer: event.organizer_name || "",
          email: event.contact_email || "",
          phone: event.contact_phone || "",
        },
      };
    default:
      return { id: uid, type, label: meta.label, data: {} };
  }
}

export function buildDefaultPageConfig(event = {}) {
  const existing = event?.page_config;
  if (existing && Array.isArray(existing.sections) && existing.sections.length > 0) {
    return {
      template: existing.template || "editorial",
      theme: {
        accent: existing.theme?.accent || "#d83b18",
        background: existing.theme?.background || "#f5f4f3",
        font: existing.theme?.font || "geist",
      },
      sections: existing.sections,
    };
  }

  return {
    template: "editorial",
    theme: {
      accent: "#d83b18",
      background: "#f5f4f3",
      font: "geist",
    },
    // Fixed ids for the starter sections: this runs on the server and again in the
    // browser, and random ids would differ between the two (hydration mismatch).
    sections: ["hero", "about", "schedule", "speakers", "sponsors", "venue", "faqs", "contact"].map(
      (type) => ({ ...createSection(type, event), id: type })
    ),
  };
}

// Copy of a section with a fresh id (used by "Duplicate"). Hero can't be duplicated.
export function duplicateSection(section) {
  return {
    ...structuredClone(section),
    id: `${section.type}-${Math.random().toString(36).slice(2, 7)}`,
    label: `${section.label} (copy)`,
    locked: false,
    hidden: false,
  };
}

// True for light colors like "#efe7de", so text drawn on them should be dark.
export function isLightColor(hex) {
  const match = /^#([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!match) return false;
  const n = parseInt(match[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}
