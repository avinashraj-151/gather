"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  GripVertical,
  ListChecks,
  Loader2,
  Lock,
  Monitor,
  Phone,
  Plus,
  Redo2,
  Shirt,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
  Check,
  AlertTriangle,
  Undo2,
  Upload,
  Eye,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveFormFields } from "@/lib/actions/form-builder";
import {
  COMMON_PRESETS,
  FIELD_TYPES,
  buildInitialFormFields,
  createFieldFromPreset,
  createFieldFromType,
  duplicateField,
  findDuplicateLabels,
  isDuplicateLabel,
  presetAlreadyAdded,
  describeRules,
  rulesProblem,
} from "@/lib/form-builder";
import { isLightColor } from "@/lib/page-builder";
import { FieldInspector, TYPE_ICONS } from "./field-inspector";


const PRESET_ICONS = {
  phone: Phone,
  college: GraduationCap,
  company: Building2,
  year: ListChecks,
  interests: Sparkles,
  tshirt: Shirt,
};

const AUTOSAVE_DELAY = 900;
const HISTORY_LIMIT = 40;
const nowMs = () => Date.now();
const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

function scrollFieldIntoView(id) {
  requestAnimationFrame(() => {
    const el = document.querySelector(`[data-field-id="${id}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}

// After adding a field, put the cursor in its label so the organizer can type right away.
function focusLabelInput() {
  setTimeout(() => {
    const input = document.getElementById("fb-label");
    input?.focus();
    input?.select();
  }, 60);
}

function FieldInputPreview({ field }) {
  const placeholder = field.placeholder || "Your answer";

  switch (field.type) {
    case "long_text":
      return (
        <div className="min-h-18 w-full rounded-lg border border-input bg-background/50 px-3 py-2 text-sm text-muted-foreground">
          {placeholder}
        </div>
      );
    case "dropdown":
      return (
        <div className="flex h-10 w-full items-center justify-between rounded-lg border border-input bg-background/50 px-3 text-sm text-muted-foreground">
          <span className="truncate">{placeholder || "Select an option"}</span>
          <ChevronDown className="size-4 shrink-0 opacity-60" />
        </div>
      );
    case "date":
      return (
        <div className="flex h-10 w-full items-center justify-between rounded-lg border border-input bg-background/50 px-3 text-sm text-muted-foreground">
          <span>{placeholder || "Pick a date"}</span>
          <CalendarDays className="size-4 shrink-0 opacity-60" />
        </div>
      );
    case "radio":
      return (
        <div className="space-y-2 pt-0.5">
          {(field.options?.length ? field.options : ["Option 1", "Option 2"]).map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2.5 text-sm text-foreground/85">
              <span className="size-4 shrink-0 rounded-full border border-foreground/30 bg-card" />
              <span className="truncate">{opt || `Option ${idx + 1}`}</span>
            </div>
          ))}
        </div>
      );
    case "checkbox":
      return (
        <div className="space-y-2 pt-0.5">
          {(field.options?.length ? field.options : ["Option 1", "Option 2"]).map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2.5 text-sm text-foreground/85">
              <span className="size-4 shrink-0 rounded border border-foreground/30 bg-card" />
              <span className="truncate">{opt || `Option ${idx + 1}`}</span>
            </div>
          ))}
        </div>
      );
    case "file":
      return (
        <div className="flex w-full items-center gap-3 rounded-xl border border-dashed border-input bg-background/50 px-3.5 py-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Upload className="size-4" />
          </span>
          <div className="min-w-0 text-xs">
            <p className="font-medium text-foreground">Drag a file here, or browse</p>
            <p className="truncate text-muted-foreground">{describeRules(field)}</p>
          </div>
        </div>
      );
    default:
      return (
        <div className="flex h-10 w-full items-center rounded-lg border border-input bg-background/50 px-3 text-sm text-muted-foreground">
          <span className="truncate">{placeholder}</span>
        </div>
      );
  }
}

export function FormBuilder({ event, initialFields }) {
  const router = useRouter();
  const [fields, setFields] = useState(() => buildInitialFormFields(initialFields));
  const [selectedId, setSelectedId] = useState(() => {
    const start = buildInitialFormFields(initialFields);
    return start[2]?.id ?? start[0]?.id ?? null;
  });
  const [viewport, setViewport] = useState("desktop");
  const [previewMode, setPreviewMode] = useState(false); // hides the side panels and editing controls

  // Undo / redo history
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const lastEditRef = useRef({ key: null, at: 0 });

  // Autosave state
  const [saveState, setSaveState] = useState(initialFields.length > 0 ? "saved" : "dirty");
  const fieldsRef = useRef(fields);
  const versionRef = useRef(0);
  const timerRef = useRef(null);
  const savingRef = useRef(false);

  // Drag-and-drop reorder state
  const [dragId, setDragId] = useState(null);
  const [dropIndex, setDropIndex] = useState(null);

  useEffect(() => {
    fieldsRef.current = fields;
  }, [fields]);

  const selectedField = fields.find((f) => f.id === selectedId) ?? fields[0] ?? null;
  const duplicateLabels = findDuplicateLabels(fields);
  const accent = event.page_config?.theme?.accent || "#d83b18";
  const ctaTextColor = isLightColor(accent) ? "#221c1b" : "#faf8f6";

  async function runSave() {
    clearTimeout(timerRef.current);
    if (savingRef.current) return false;
    savingRef.current = true;
    setSaveState("saving");
    const version = versionRef.current;

    let result;
    try {
      result = await saveFormFields(event.id, fieldsRef.current);
    } catch {
      result = { error: "We couldn't reach the server. Check your connection." };
    }
    savingRef.current = false;

    if (result?.error) {
      setSaveState("error");
      toast.error(result.error, {
        id: "form-save",
        action: { label: "Retry", onClick: () => runSave() },
      });
      return false;
    }
    if (versionRef.current !== version) {
      setSaveState("dirty");
      return runSave();
    }
    setSaveState("saved");
    return true;
  }

  function markChanged() {
    versionRef.current += 1;
    setSaveState("dirty");
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(runSave, AUTOSAVE_DELAY);
  }

  const updateFields = (updater, key = null) => {
    const next = typeof updater === "function" ? updater(fields) : updater;
    const now = nowMs();
    const sameBurst = key && lastEditRef.current.key === key && now - lastEditRef.current.at < 1000;
    if (!sameBurst) setPast((p) => [...p.slice(-(HISTORY_LIMIT - 1)), fields]);
    lastEditRef.current = { key, at: now };
    setFuture([]);
    setFields(next);
    markChanged();
  };

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [fields, ...f]);
    setFields(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    lastEditRef.current = { key: null, at: 0 };
    markChanged();
  };

  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, fields]);
    setFields(future[0]);
    setFuture((f) => f.slice(1));
    lastEditRef.current = { key: null, at: 0 };
    markChanged();
  };

  const addTypeField = (type) => {
    const created = createFieldFromType(type);
    updateFields((prev) => [...prev, created]);
    setSelectedId(created.id);
    scrollFieldIntoView(created.id);
    focusLabelInput();
  };

  const addPresetField = (preset) => {
    const created = createFieldFromPreset(preset);
    updateFields((prev) => [...prev, created]);
    setSelectedId(created.id);
    scrollFieldIntoView(created.id);
  };

  const duplicateSelected = (id) => {
    const idx = fields.findIndex((f) => f.id === id);
    if (idx < 0) return;
    const copy = duplicateField(fields[idx]);
    const next = [...fields];
    next.splice(idx + 1, 0, copy);
    updateFields(next);
    setSelectedId(copy.id);
    scrollFieldIntoView(copy.id);
    focusLabelInput();
  };

  const updateSelectedField = (nextField) => {
    updateFields(
      (prev) => prev.map((f) => (f.id === nextField.id ? nextField : f)),
      `field:${nextField.id}`
    );
  };

  const removeField = (id) => {
    const target = fields.find((f) => f.id === id);
    if (!target) return;
    const idx = fields.indexOf(target);
    const next = fields.filter((f) => f.id !== id);
    updateFields(next);
    if (selectedId === id) {
      setSelectedId(next[Math.max(0, idx - 1)]?.id ?? null);
    }
    toast(`"${target.label}" removed`, {
      action: { label: "Undo", onClick: () => shortcutsRef.current.undo() },
    });
  };

  const moveFieldTo = (from, to) => {
    const next = [...fields];
    const [item] = next.splice(from, 1);
    const insertAt = Math.max(0, to > from ? to - 1 : to);
    if (insertAt === from) return;
    next.splice(insertAt, 0, item);
    updateFields(next);
  };

  const moveField = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    moveFieldTo(index, direction > 0 ? target + 1 : target);
  };

  const saveNow = async () => {
    if (saveState === "saved") {
      toast.success("Form is already saved");
      return;
    }
    if (await runSave()) toast.success("Registration form saved");
  };

  const leaveTo = async (href) => {
    if (saveState !== "saved" && !(await runSave())) return;
    router.push(href);
  };

  // Keyboard shortcuts (Cmd/Ctrl+S, Z, Shift+Z)
  const shortcutsRef = useRef({});
  useEffect(() => {
    shortcutsRef.current = { undo, redo, saveNow, previewMode, selectedId: selectedField?.id, duplicateSelected, removeField };
  });
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = isMac() ? e.metaKey : e.ctrlKey;
      const actions = shortcutsRef.current;
      const typing = e.target.closest?.("input, textarea, select, [contenteditable=true]");
      if (e.key === "Escape") {
        setPreviewMode(false);
        return;
      }
      // Delete / Backspace removes the selected field (with an Undo toast), but never while typing.
      if (!mod && !typing && !actions.previewMode && (e.key === "Delete" || e.key === "Backspace") && actions.selectedId) {
        e.preventDefault();
        actions.removeField(actions.selectedId);
        return;
      }
      if (!mod) return;
      if (e.key.toLowerCase() === "d" && actions.selectedId) {
        e.preventDefault();
        actions.duplicateSelected(actions.selectedId);
        return;
      }
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        shortcutsRef.current.saveNow();
      } else if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        shortcutsRef.current.undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        shortcutsRef.current.redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const modKey = isMac() ? "⌘" : "Ctrl";
  const statusText = {
    saved: "All changes saved",
    dirty: "Unsaved changes",
    saving: "Saving…",
    error: "Couldn't save",
  }[saveState];

  return (
    <div className="flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-background lg:h-svh">
      {/* Top Bar — identical shell layout to "Create an event" and "Design landing page" */}
      <header className="z-20 shrink-0 border-b bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto_1fr]">
          <Button
            type="button"
            variant="outline"
            onClick={() => leaveTo(`/dashboard/events/${event.id}/builder`)}
            className="group h-9 justify-self-start rounded-full border-foreground/10 bg-card px-3.5 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            <ArrowLeft
              data-icon="inline-start"
              className="transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
            />
            Back to landing page
          </Button>

          <div className="col-span-2 order-last text-center sm:col-span-1 sm:order-none">
            <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
              Registration form
            </h1>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={saveNow}
            title={`Save (${modKey}+S)`}
            className="h-9 justify-self-end rounded-full border-foreground/10 bg-card px-4 text-sm font-medium shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            {saveState === "saving" && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Save draft
          </Button>
        </div>
      </header>

      {/* 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT PANE: Add a field + Common fields */}
        <aside className={`w-[244px] shrink-0 flex-col border-r bg-card xl:w-[260px] ${previewMode ? "hidden" : "flex"}`}>
          <div className="border-b px-4 py-3.5">
            <h2 className="font-heading text-sm font-bold tracking-tight text-foreground">
              Add a field
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Choose what you need to collect.
            </p>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="space-y-1.5">
              {FIELD_TYPES.map((item) => {
                const Icon = TYPE_ICONS[item.type] ?? Type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => addTypeField(item.type)}
                    className="group flex w-full cursor-pointer items-center justify-between rounded-xl border border-foreground/[0.08] bg-background/60 px-3 py-2 text-left text-xs font-medium text-foreground transition-all hover:border-primary/40 hover:bg-primary/[0.04]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="size-4 text-muted-foreground transition-colors group-hover:text-primary" />
                      <span>{item.label}</span>
                    </span>
                    <Plus className="size-3.5 text-muted-foreground transition-colors group-hover:text-primary" />
                  </button>
                );
              })}
            </div>

            <div className="mt-5 border-t pt-4">
              <p className="mb-2.5 px-1 font-heading text-xs font-bold tracking-tight text-foreground">
                Common fields
              </p>
              <div className="space-y-1.5">
                {COMMON_PRESETS.map((preset) => {
                  const Icon = PRESET_ICONS[preset.key] ?? Plus;
                  const added = presetAlreadyAdded(fields, preset);
                  if (added) {
                    // Already in the form: clicking jumps to it instead of adding a second copy.
                    const existing = fields.find((f) => f.label.trim().toLowerCase() === preset.label.toLowerCase());
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => {
                          setSelectedId(existing.id);
                          scrollFieldIntoView(existing.id);
                        }}
                        title="Already in your form"
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-dashed border-foreground/[0.08] px-3 py-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon className="size-3.5 shrink-0" />
                          <span className="truncate">{preset.label}</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-emerald-700">
                          <Check className="size-3" /> Added
                        </span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => addPresetField(preset)}
                      className="group flex w-full cursor-pointer items-center justify-between rounded-xl border border-foreground/[0.08] bg-card px-3 py-2 text-left text-xs font-medium text-foreground/90 transition-all hover:border-primary/40 hover:bg-primary/[0.04]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                        <span className="truncate">{preset.label}</span>
                      </span>
                      <Plus className="size-3.5 shrink-0 text-muted-foreground/70 transition-colors group-hover:text-primary" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER PANE: Form Preview */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#ece8e3]">
          {/* Preview toolbar: same layout as the landing page builder
              (viewport + undo/redo on the left, Preview on the right) */}
          <div className="flex shrink-0 items-center justify-between gap-3 px-6 pt-4 pb-3">
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Preview viewport"
                className="inline-flex items-center rounded-xl border border-foreground/[0.08] bg-card/90 p-0.5 shadow-2xs backdrop-blur-sm"
              >
                <button
                  type="button"
                  onClick={() => setViewport("desktop")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                    viewport === "desktop"
                      ? "bg-primary/12 text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Monitor className="size-3.5" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setViewport("mobile")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                    viewport === "mobile"
                      ? "bg-primary/12 text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Smartphone className="size-3.5" /> Mobile
                </button>
              </div>

              {!previewMode && (
                <div className="inline-flex items-center rounded-xl border border-foreground/[0.08] bg-card/90 p-0.5 shadow-2xs backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={undo}
                    disabled={!past.length}
                    aria-label="Undo"
                    title={`Undo (${modKey}+Z)`}
                    className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                  >
                    <Undo2 className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={redo}
                    disabled={!future.length}
                    aria-label="Redo"
                    title={`Redo (${modKey}+Shift+Z)`}
                    className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                  >
                    <Redo2 className="size-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPreviewMode((on) => !on)}
              aria-pressed={previewMode}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium shadow-2xs transition-colors ${
                previewMode
                  ? "border-transparent bg-foreground text-background hover:bg-foreground/90"
                  : "border-foreground/[0.08] bg-card/90 text-foreground hover:bg-muted"
              }`}
            >
              {previewMode ? (
                <>
                  <X className="size-3.5" /> Exit preview
                </>
              ) : (
                <>
                  <Eye className="size-3.5" /> Preview
                </>
              )}
            </button>
          </div>

          {/* Centered live registration form card */}
          <div className="flex-1 overflow-auto px-5 pb-8">
            <div
              className={`mx-auto w-full rounded-2xl border border-foreground/[0.08] bg-card shadow-[0_24px_60px_-24px_rgba(34,28,27,0.2)] transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                viewport === "mobile" ? "max-w-[380px] p-5" : "max-w-[560px] p-7 sm:p-9"
              }`}
            >
              {/* Form card header */}
              <p
                style={{ color: accent }}
                className="text-[11px] font-semibold tracking-[0.18em] uppercase"
              >
                {event.name}
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-foreground">
                Save your spot.
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tell us a little about yourself.
              </p>

              {/* Core always-collected fields (Full name & Email) */}
              <div className="mt-6 space-y-3">
                {[
                  { label: "Full name", placeholder: "Your full name" },
                  { label: "Email address", placeholder: "you@example.com" },
                ].map((core) => (
                  <div
                    key={core.label}
                    className="rounded-xl border border-transparent px-3 py-2.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {core.label} <span className="text-primary">*</span>
                      </span>
                      <span className={`items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground ${previewMode ? "hidden" : "inline-flex"}`}>
                        <Lock className="size-2.5" /> Core
                      </span>
                    </div>
                    <div className="flex h-10 items-center rounded-lg border border-input bg-background/50 px-3 text-sm text-muted-foreground">
                      {core.placeholder}
                    </div>
                  </div>
                ))}
              </div>

              {/* Editable custom fields */}
              <ul
                className="mt-2 space-y-2"
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setDropIndex(null);
                }}
              >
                {fields.map((field, index) => {
                  const isSelected = !previewMode && selectedField?.id === field.id;
                  const isDragging = dragId === field.id;

                  return (
                    <li
                      key={field.id}
                      data-field-id={field.id}
                      draggable={!previewMode}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", field.id);
                        setDragId(field.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setDropIndex(null);
                      }}
                      onDragOver={(e) => {
                        if (!dragId) return;
                        e.preventDefault();
                        const rect = e.currentTarget.getBoundingClientRect();
                        const after = e.clientY > rect.top + rect.height / 2;
                        setDropIndex(after ? index + 1 : index);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const from = fields.findIndex((f) => f.id === dragId);
                        if (from >= 0 && dropIndex !== null) moveFieldTo(from, dropIndex);
                        setDragId(null);
                        setDropIndex(null);
                      }}
                      onClick={() => !previewMode && setSelectedId(field.id)}
                      className={`group relative flex items-start gap-2.5 rounded-xl border px-3 py-3 transition-all ${
                        previewMode
                          ? "border-transparent"
                          : isSelected
                          ? "border-[1.5px] border-primary bg-primary/[0.025] shadow-[0_0_0_3px_rgba(216,59,24,0.08)]"
                          : "border-transparent hover:border-foreground/15 hover:bg-muted/30"
                      } ${isDragging ? "opacity-40" : ""}`}
                    >
                      {dragId && dropIndex === index && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-3 -top-1 h-0.5 rounded-full bg-primary"
                        />
                      )}
                      {dragId && dropIndex === fields.length && index === fields.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-3 -bottom-1 h-0.5 rounded-full bg-primary"
                        />
                      )}

                      <GripVertical
                        aria-hidden="true"
                        className={`mt-0.5 size-4 shrink-0 cursor-grab text-muted-foreground/45 transition-colors group-hover:text-muted-foreground ${previewMode ? "hidden" : ""}`}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-foreground">
                              {field.label || "Untitled field"}
                              {field.required && <span className="ml-0.5 text-primary">*</span>}
                            </span>
                            {!field.required && (
                              <span className="text-[11px] font-normal text-muted-foreground">
                                Optional
                              </span>
                            )}
                            {!previewMode && (!field.label.trim() || isDuplicateLabel(duplicateLabels, field) || rulesProblem(field)) && (
                              <span
                                title={!field.label.trim() ? "This question has no label" : rulesProblem(field) ?? "Same label as another question"}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-medium text-amber-800"
                              >
                                <AlertTriangle className="size-2.5" />
                                {!field.label.trim() ? "No label" : rulesProblem(field) ? "Check rules" : "Duplicate"}
                              </span>
                            )}
                          </div>

                          <div
                            className={`shrink-0 items-center gap-1 ${previewMode ? "hidden" : "flex"}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isSelected && field.required && (
                              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                Required
                              </span>
                            )}
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveField(index, -1)}
                              aria-label={`Move ${field.label} up`}
                              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                            >
                              <ChevronUp className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={index === fields.length - 1}
                              onClick={() => moveField(index, 1)}
                              aria-label={`Move ${field.label} down`}
                              className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                            >
                              <ChevronDown className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeField(field.id)}
                              aria-label={`Delete ${field.label}`}
                              className={`flex size-6 cursor-pointer items-center justify-center rounded-md transition-all hover:bg-destructive/15 hover:text-destructive ${
                                isSelected
                                  ? "text-primary opacity-100"
                                  : "text-muted-foreground opacity-0 group-hover:opacity-100"
                              }`}
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </div>

                        <FieldInputPreview field={field} />
                        {field.type !== "file" && describeRules(field) && (
                          <p className="mt-1.5 text-[11px] text-muted-foreground">{describeRules(field)}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {fields.length === 0 && (
                <div className="mt-4 rounded-xl border border-dashed border-foreground/15 bg-background/50 px-4 py-6 text-center">
                  <p className="text-xs font-medium text-foreground">No custom questions yet</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Add fields from the left panel to ask attendees extra details.
                  </p>
                </div>
              )}

              {/* Preview submit button */}
              <div className="mt-7 flex flex-col items-center">
                <span
                  style={{ backgroundColor: accent, color: ctaTextColor }}
                  className="inline-flex h-11 items-center gap-2 rounded-full px-8 text-sm font-semibold shadow-sm"
                >
                  Register for free <ArrowRight className="size-4" />
                </span>
                <p className="mt-2.5 text-xs text-muted-foreground">No account needed.</p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT PANE: Field settings inspector */}
        <aside className={`hidden w-[296px] shrink-0 border-l bg-card xl:w-[316px] ${previewMode ? "" : "lg:block"}`}>
          <FieldInspector
            field={selectedField}
            onChange={updateSelectedField}
            onDelete={() => selectedField && removeField(selectedField.id)}
            onDuplicate={() => selectedField && duplicateSelected(selectedField.id)}
            duplicateLabel={Boolean(selectedField) && isDuplicateLabel(duplicateLabels, selectedField)}
            saveStatus={`Saves automatically · ${modKey}+D duplicate · ${modKey}+Z undo`}
          />
        </aside>
      </div>

      {/* Bottom Bar — identical shell layout to "Create an event" and "Design landing page" */}
      <footer className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-4 border-t bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div
          className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground"
          aria-live="polite"
        >
          <span
            className={`size-2 rounded-full ${
              saveState === "saved"
                ? "bg-emerald-600"
                : saveState === "error"
                  ? "bg-destructive"
                  : "animate-pulse bg-primary"
            }`}
          />
          <span>
            {statusText} · {fields.length} custom {fields.length === 1 ? "field" : "fields"}
          </span>
          {saveState === "error" && (
            <button
              type="button"
              onClick={runSave}
              className="cursor-pointer font-medium text-primary hover:underline"
            >
              Retry
            </button>
          )}
        </div>

        <Button
          type="button"
          size="lg"
          disabled={saveState === "saving"}
          onClick={() => leaveTo(`/dashboard/events/${event.id}/tickets`)}
          className="group h-10 rounded-full px-6 text-sm font-medium shadow-xs"
        >
          {saveState === "saving" ? (
            <>
              <Loader2 className="animate-spin" data-icon="inline-start" /> Saving…
            </>
          ) : (
            <>
              Save &amp; continue
              <ArrowRight
                data-icon="inline-end"
                className="transition-transform duration-200 ease-out group-hover:translate-x-0.5"
              />
            </>
          )}
        </Button>
      </footer>
    </div>
  );
}
