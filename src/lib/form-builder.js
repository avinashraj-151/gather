// Field types, presets, and defaults for the Registration Form Builder.
// Matches the `public.field_type` Postgres enum and `public.form_fields` table.

export const FIELD_TYPES = [
  { type: "short_text", label: "Short text", placeholder: "Your answer" },
  { type: "long_text", label: "Long text", placeholder: "Share a few details…" },
  { type: "email", label: "Email", placeholder: "you@example.com" },
  { type: "phone", label: "Phone", placeholder: "+91 98765 43210" },
  { type: "number", label: "Number", placeholder: "0" },
  { type: "dropdown", label: "Dropdown", placeholder: "Select an option", hasOptions: true },
  { type: "radio", label: "Radio buttons", hasOptions: true },
  { type: "checkbox", label: "Checkboxes", hasOptions: true },
  { type: "date", label: "Date", placeholder: "Pick a date" },
  { type: "file", label: "File upload" },
];

// ---- Validation rules -------------------------------------------------
// Stored per field in form_fields.rules (jsonb). The same rules are checked in
// the browser (validateAnswer below) and again in Postgres (register_for_event).

// File kinds an organizer can allow. Storage also enforces a 10 MB cap and these types.
export const FILE_KINDS = [
  { id: "image", label: "Images", hint: "PNG, JPG, WebP", mime: ["image/png", "image/jpeg", "image/webp"] },
  { id: "pdf", label: "PDF", hint: "PDF", mime: ["application/pdf"] },
  {
    id: "doc",
    label: "Word",
    hint: "DOC, DOCX",
    mime: [
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
];
export const FILE_MAX_MB = 10;

export function defaultRules(type) {
  if (type === "file") return { fileTypes: ["image", "pdf"], maxSizeMb: 5 };
  return {};
}

// Which rule inputs each field type supports.
export function ruleKind(type) {
  if (type === "short_text" || type === "long_text") return "length";
  if (type === "number") return "range";
  if (type === "file") return "file";
  return null;
}

// Keeps only the rules that make sense for the type (e.g. after switching type).
export function cleanRules(type, rules = {}) {
  const kind = ruleKind(type);
  const pick = (keys) =>
    Object.fromEntries(keys.filter((k) => rules[k] !== undefined && rules[k] !== null && rules[k] !== "").map((k) => [k, rules[k]]));
  if (kind === "length") return pick(["minLength", "maxLength"]);
  if (kind === "range") return pick(["min", "max"]);
  if (kind === "file") return { ...defaultRules("file"), ...pick(["fileTypes", "maxSizeMb"]) };
  return {};
}

// Problem with the rules themselves (shown to the organizer), or null.
export function rulesProblem(field) {
  const r = field.rules ?? {};
  if (r.minLength != null && r.maxLength != null && Number(r.minLength) > Number(r.maxLength)) {
    return "Minimum length is bigger than the maximum.";
  }
  if (r.min != null && r.max != null && Number(r.min) > Number(r.max)) {
    return "Minimum value is bigger than the maximum.";
  }
  if (field.type === "file" && !(r.fileTypes ?? []).length) return "Allow at least one file type.";
  return null;
}

// Short hint shown under the field, e.g. "10–200 characters" or "PDF, Images · up to 5 MB".
export function describeRules(field) {
  const r = field.rules ?? {};
  const kind = ruleKind(field.type);
  if (kind === "length") {
    if (r.minLength != null && r.maxLength != null) return `${r.minLength}–${r.maxLength} characters`;
    if (r.minLength != null) return `At least ${r.minLength} characters`;
    if (r.maxLength != null) return `Up to ${r.maxLength} characters`;
  }
  if (kind === "range") {
    if (r.min != null && r.max != null) return `Between ${r.min} and ${r.max}`;
    if (r.min != null) return `${r.min} or more`;
    if (r.max != null) return `${r.max} or less`;
  }
  if (kind === "file") {
    const kinds = FILE_KINDS.filter((k) => (r.fileTypes ?? []).includes(k.id)).map((k) => k.hint);
    return `${kinds.join(", ") || "Any file"} · up to ${r.maxSizeMb ?? FILE_MAX_MB} MB`;
  }
  return "";
}

// Checks one attendee answer against the field. Returns an error message or null.
// For file fields, `value` is the File the attendee picked.
export function validateAnswer(field, value) {
  const r = field.rules ?? {};
  const empty =
    value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
  if (empty) return field.required ? `${field.label} is required` : null;

  switch (field.type) {
    case "short_text":
    case "long_text": {
      const length = String(value).trim().length;
      if (r.minLength != null && length < r.minLength) return `${field.label} needs at least ${r.minLength} characters`;
      if (r.maxLength != null && length > r.maxLength) return `${field.label} can be at most ${r.maxLength} characters`;
      return null;
    }
    case "number": {
      const n = Number(value);
      if (!Number.isFinite(n)) return `${field.label} must be a number`;
      if (r.min != null && n < r.min) return `${field.label} must be at least ${r.min}`;
      if (r.max != null && n > r.max) return `${field.label} must be at most ${r.max}`;
      return null;
    }
    case "email":
      return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(value)) ? null : `Enter a valid email for ${field.label}`;
    case "phone":
      return /^\+?[0-9]{10,15}$/.test(String(value).replace(/[\s-]/g, "")) ? null : `Enter a valid phone number for ${field.label}`;
    case "file": {
      const allowed = FILE_KINDS.filter((k) => (r.fileTypes ?? []).includes(k.id)).flatMap((k) => k.mime);
      if (!allowed.includes(value.type)) return `${field.label}: this file type isn't allowed`;
      const maxMb = r.maxSizeMb ?? FILE_MAX_MB;
      if (value.size > maxMb * 1024 * 1024) return `${field.label} must be ${maxMb} MB or smaller`;
      return null;
    }
    default:
      return null;
  }
}

export const COMMON_PRESETS = [
  {
    key: "phone",
    label: "Phone number",
    type: "phone",
    required: false,
    placeholder: "+91 98765 43210",
    options: [],
  },
  {
    key: "college",
    label: "College / university",
    type: "short_text",
    required: false,
    placeholder: "Your institution",
    options: [],
  },
  {
    key: "company",
    label: "Company / organization",
    type: "short_text",
    required: false,
    placeholder: "Where you work",
    options: [],
  },
  {
    key: "year",
    label: "Year of study",
    type: "dropdown",
    required: true,
    placeholder: "Select your year",
    options: ["Year 1", "Year 2", "Year 3", "Year 4"],
  },
  {
    key: "interests",
    label: "What would you like to explore?",
    type: "checkbox",
    required: false,
    placeholder: "",
    options: ["Talks", "Workshops", "Networking"],
  },
  {
    key: "tshirt",
    label: "T-shirt size",
    type: "radio",
    required: false,
    placeholder: "",
    options: ["S", "M", "L", "XL"],
  },
];

export function fieldHasOptions(type) {
  return type === "dropdown" || type === "radio" || type === "checkbox";
}

export function fieldUsesPlaceholder(type) {
  return type !== "radio" && type !== "checkbox" && type !== "file";
}

function makeUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function createFieldFromType(type) {
  const meta = FIELD_TYPES.find((f) => f.type === type) ?? FIELD_TYPES[0];
  return {
    id: makeUuid(),
    label: meta.label,
    type: meta.type,
    required: false,
    placeholder: meta.placeholder ?? "",
    options: meta.hasOptions ? ["Option 1", "Option 2", "Option 3"] : [],
    rules: defaultRules(meta.type),
  };
}

export function createFieldFromPreset(preset) {
  return {
    id: makeUuid(),
    label: preset.label,
    type: preset.type,
    required: Boolean(preset.required),
    placeholder: preset.placeholder ?? "",
    options: Array.isArray(preset.options) ? [...preset.options] : [],
    rules: defaultRules(preset.type),
  };
}

// Copy of a field with a new id, placed right after the original.
export function duplicateField(field) {
  return {
    ...field,
    id: makeUuid(),
    label: `${field.label} (copy)`.slice(0, 100),
    options: [...(field.options ?? [])],
    rules: { ...(field.rules ?? {}) },
  };
}

const normLabel = (label) => String(label ?? "").trim().toLowerCase();

// Labels used by more than one field (the CSV export uses labels as column names).
export function findDuplicateLabels(fields) {
  const seen = new Map();
  fields.forEach((f) => seen.set(normLabel(f.label), (seen.get(normLabel(f.label)) ?? 0) + 1));
  return new Set([...seen].filter(([label, count]) => label && count > 1).map(([label]) => label));
}

export function isDuplicateLabel(duplicates, field) {
  return duplicates.has(normLabel(field.label));
}

// True when a common-field preset is already in the form.
export function presetAlreadyAdded(fields, preset) {
  return fields.some((f) => normLabel(f.label) === normLabel(preset.label));
}

export function buildInitialFormFields(dbFields = []) {
  if (Array.isArray(dbFields) && dbFields.length > 0) {
    return dbFields.map((f) => ({
      id: f.id,
      label: f.label ?? "Untitled field",
      type: f.type ?? "short_text",
      required: Boolean(f.required),
      placeholder: f.placeholder ?? "",
      options: Array.isArray(f.options) ? f.options.map(String) : [],
      // `rules` exists after migration 002; older rows (or a database without it) get none.
      rules: f.rules && typeof f.rules === "object" ? f.rules : defaultRules(f.type),
    }));
  }

  // Helpful starter fields for a brand-new event (mirrors the reference layout).
  return [
    createFieldFromPreset(COMMON_PRESETS[0]), // Phone number
    createFieldFromPreset(COMMON_PRESETS[1]), // College / university
    createFieldFromPreset(COMMON_PRESETS[3]), // Year of study (Dropdown, required)
    createFieldFromPreset(COMMON_PRESETS[4]), // What would you like to explore? (Checkboxes)
  ];
}
