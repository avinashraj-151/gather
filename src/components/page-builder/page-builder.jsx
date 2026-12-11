"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Popover } from "radix-ui";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  Mail,
  MapPin,
  Monitor,
  Pipette,
  Plus,
  Redo2,
  Smartphone,
  Tag,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { savePageConfig } from "@/lib/actions/page-builder";
import {
  ACCENT_SWATCHES,
  BACKGROUND_OPTIONS,
  FONT_OPTIONS,
  SECTION_CATALOG,
  TEMPLATES,
  buildDefaultPageConfig,
  createSection,
  duplicateSection,
  isLightColor,
} from "@/lib/page-builder";
import { PagePreview } from "./page-preview";
import { SectionInspector } from "./section-inspector";

const SECTION_ICONS = {
  hero: ImageIcon,
  about: FileText,
  schedule: CalendarDays,
  speakers: Users,
  sponsors: Tag,
  venue: MapPin,
  faqs: HelpCircle,
  contact: Mail,
};

const ZOOM_OPTIONS = [
  { value: "fit", label: "Fit to screen" },
  { value: 100, label: "100%" },
  { value: 90, label: "90%" },
  { value: 80, label: "80%" },
  { value: 75, label: "75%" },
];
const AUTOSAVE_DELAY = 800; // ms after the last change
const HISTORY_LIMIT = 50;

// Event handlers use this (not Date.now() directly) so the React Compiler lint knows it isn't called during render.
const nowMs = () => Date.now();

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

// Scrolls the live preview canvas to a section (after React has drawn it).
function scrollPreviewTo(id) {
  requestAnimationFrame(() => {
    const canvas = document.getElementById("builder-canvas");
    const target = canvas?.querySelector(`[data-section-id="${id}"]`);
    if (!canvas || !target) return;
    const offset = target.getBoundingClientRect().top - canvas.getBoundingClientRect().top;
    canvas.scrollTo({ top: canvas.scrollTop + offset - 24, behavior: "smooth" });
  });
}

export function PageBuilder({ event }) {
  const router = useRouter();
  const [config, setConfig] = useState(() => buildDefaultPageConfig(event));
  const [selectedId, setSelectedId] = useState(() => {
    const initial = buildDefaultPageConfig(event);
    return initial.sections[1]?.id ?? initial.sections[0]?.id ?? "hero";
  });
  const [viewport, setViewport] = useState("desktop");
  const [zoom, setZoom] = useState("fit");
  const [resolvedZoom, setResolvedZoom] = useState(90);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  // Undo / redo: snapshots of the whole page config.
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);
  const lastEditRef = useRef({ key: null, at: 0 });

  // Autosave: "saved" | "dirty" | "saving" | "error"
  const [saveState, setSaveState] = useState("saved");
  const configRef = useRef(config);
  const versionRef = useRef(0); // bumps on every change
  const timerRef = useRef(null);
  const savingRef = useRef(false);

  // Drag and drop in the sections list
  const [dragId, setDragId] = useState(null);
  const [dropIndex, setDropIndex] = useState(null);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const selectedSection =
    config.sections.find((s) => s.id === selectedId) ?? config.sections[0] ?? null;

  // Saves the latest config. If more edits arrive while a save is running,
  // it saves again afterwards so the newest version always wins.
  async function runSave() {
    clearTimeout(timerRef.current);
    if (savingRef.current) return false;
    savingRef.current = true;
    setSaveState("saving");
    const version = versionRef.current;

    let result;
    try {
      result = await savePageConfig(event.id, configRef.current);
    } catch {
      result = { error: "We couldn't reach the server. Check your connection." };
    }
    savingRef.current = false;

    if (result?.error) {
      setSaveState("error");
      toast.error(result.error, { id: "page-save", action: { label: "Retry", onClick: () => runSave() } });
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

  // Every edit goes through here. `key` groups rapid edits (like typing in one
  // field) into a single undo step.
  const updateConfig = (updater, key = null) => {
    const next = typeof updater === "function" ? updater(config) : updater;
    const now = nowMs();
    const sameBurst = key && lastEditRef.current.key === key && now - lastEditRef.current.at < 1000;
    if (!sameBurst) setPast((p) => [...p.slice(-(HISTORY_LIMIT - 1)), config]);
    lastEditRef.current = { key, at: now };
    setFuture([]);
    setConfig(next);
    markChanged();
  };

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [config, ...f]);
    setConfig(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    lastEditRef.current = { key: null, at: 0 };
    markChanged();
  };

  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, config]);
    setConfig(future[0]);
    setFuture((f) => f.slice(1));
    lastEditRef.current = { key: null, at: 0 };
    markChanged();
  };

  const selectSection = (id, scroll = true) => {
    setSelectedId(id);
    if (scroll) scrollPreviewTo(id);
  };

  // Moves a section so it ends up before position `to` (Hero always stays first).
  const moveSectionTo = (from, to) => {
    if (config.sections[from]?.locked) return;
    const next = [...config.sections];
    const [item] = next.splice(from, 1);
    const insertAt = Math.max(1, to > from ? to - 1 : to);
    if (insertAt === from) return;
    next.splice(insertAt, 0, item);
    updateConfig((prev) => ({ ...prev, sections: next }));
  };

  const moveSection = (index, direction) => {
    const target = index + direction;
    if (target < 1 || target >= config.sections.length) return;
    moveSectionTo(index, direction > 0 ? target + 1 : target);
  };

  const toggleHidden = (id) => {
    updateConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id && !s.locked ? { ...s, hidden: !s.hidden } : s)),
    }));
  };

  const showAllHidden = () => {
    updateConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.hidden ? { ...s, hidden: false } : s)),
    }));
  };

  const removeSection = (id) => {
    const section = config.sections.find((s) => s.id === id);
    if (!section || section.locked) return;
    const index = config.sections.indexOf(section);
    updateConfig((prev) => ({ ...prev, sections: prev.sections.filter((s) => s.id !== id) }));
    if (selectedId === id) {
      setSelectedId(config.sections[index - 1]?.id ?? "hero");
    }
    // The undo button in the toast uses the latest undo (not this render's copy).
    toast(`${section.label} removed`, {
      action: { label: "Undo", onClick: () => shortcutsRef.current.undo() },
    });
  };

  const duplicate = (id) => {
    const index = config.sections.findIndex((s) => s.id === id);
    if (index < 0 || config.sections[index].locked) return;
    const copy = duplicateSection(config.sections[index]);
    const next = [...config.sections];
    next.splice(index + 1, 0, copy);
    updateConfig((prev) => ({ ...prev, sections: next }));
    selectSection(copy.id);
  };

  const addSection = (type) => {
    const created = createSection(type, event);
    updateConfig((prev) => ({ ...prev, sections: [...prev.sections, created] }));
    selectSection(created.id);
    setAddOpen(false);
  };

  const updateSectionData = (nextData) => {
    if (!selectedSection) return;
    const id = selectedSection.id;
    updateConfig(
      (prev) => ({
        ...prev,
        sections: prev.sections.map((s) => (s.id === id ? { ...s, data: nextData } : s)),
      }),
      `section:${id}`
    );
  };

  const setTheme = (patch, key = null) =>
    updateConfig((p) => ({ ...p, theme: { ...p.theme, ...patch } }), key);

  // Save now (Save draft button / Cmd+S).
  const saveNow = async () => {
    if (saveState === "saved") {
      toast.success("All changes are saved");
      return;
    }
    if (await runSave()) toast.success("Landing page saved");
  };

  // Leaving the builder: save first so nothing is lost.
  const leaveTo = async (href) => {
    if (saveState !== "saved" && !(await runSave())) return;
    router.push(href);
  };

  // Keyboard shortcuts. A ref keeps the listener pointing at the latest functions.
  const shortcutsRef = useRef({});
  useEffect(() => {
    shortcutsRef.current = { undo, redo, saveNow };
  });
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = isMac() ? e.metaKey : e.ctrlKey;
      const actions = shortcutsRef.current;
      if (e.key === "Escape") {
        setPreviewMode(false);
        return;
      }
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        actions.saveNow();
      } else if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        actions.undo();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        actions.redo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Warn before closing the tab while changes are not saved yet.
  useEffect(() => {
    if (saveState === "saved") return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveState]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const modKey = isMac() ? "⌘" : "Ctrl";
  const statusText = {
    saved: "All changes saved",
    dirty: "Saving soon…",
    saving: "Saving…",
    error: "Couldn't save",
  }[saveState];
  const isCustomAccent = !ACCENT_SWATCHES.some((sw) => sw.value.toLowerCase() === config.theme.accent.toLowerCase());
  const hiddenCount = config.sections.filter((s) => s.hidden).length;

  return (
    <div className="flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-background lg:h-svh">
      {/* Top Bar — identical shell layout to "Create an event" */}
      <header className="z-20 shrink-0 border-b bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto_1fr]">
          <Button
            type="button"
            onClick={() => leaveTo(`/dashboard/events/${event.id}`)}
            variant="outline"
            className="group h-9 justify-self-start rounded-full border-foreground/10 bg-card px-3.5 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            <ArrowLeft
              data-icon="inline-start"
              className="transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
            />
            Back to event
          </Button>

          <div className="col-span-2 order-last text-center sm:col-span-1 sm:order-none">
            <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
              Design landing page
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
        {/* LEFT PANE: Page Sections + Global Theme */}
        <aside className={`w-[240px] shrink-0 flex-col border-r bg-card xl:w-[256px] ${previewMode ? "hidden" : "flex"}`}>
          {/* Sections header + Add section popover */}
          <div className="flex items-center justify-between border-b px-4 py-3.5">
            <h2 className="font-heading text-sm font-bold tracking-tight text-foreground">
              Page sections
            </h2>

            <Popover.Root open={addOpen} onOpenChange={setAddOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-foreground/10 bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-foreground/20 hover:bg-muted"
                >
                  <Plus className="size-3.5" /> Add section
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-56 rounded-2xl border border-foreground/[0.08] bg-popover p-1.5 shadow-[0_18px_44px_-14px_rgba(34,28,27,0.22)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                >
                  <p className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Insert section
                  </p>
                  {SECTION_CATALOG.filter((s) => !s.locked).map((item) => {
                    const Icon = SECTION_ICONS[item.type] ?? FileText;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => addSection(item.type)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted"
                      >
                        <Icon className="size-4 text-muted-foreground" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>

          {/* Section list: click to edit, drag the grip to reorder, eye to hide */}
          <div className="flex-1 overflow-y-auto px-2.5 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <ul
              className="space-y-0.5"
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setDropIndex(null);
              }}
            >
              {config.sections.map((section, index) => {
                const Icon = SECTION_ICONS[section.type] ?? FileText;
                const active = selectedSection?.id === section.id;
                const canMoveUp = !section.locked && index > 1;
                const canMoveDown = !section.locked && index < config.sections.length - 1;
                const isDragging = dragId === section.id;

                return (
                  <li
                    key={section.id}
                    draggable={!section.locked}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", section.id);
                      setDragId(section.id);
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
                      setDropIndex(Math.max(1, after ? index + 1 : index));
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = config.sections.findIndex((s) => s.id === dragId);
                      if (from >= 0 && dropIndex !== null) moveSectionTo(from, dropIndex);
                      setDragId(null);
                      setDropIndex(null);
                    }}
                    className={`group relative flex items-center gap-1 rounded-xl pr-1.5 transition-colors ${
                      active
                        ? "bg-primary/10 text-primary"
                        : "text-foreground/80 hover:bg-muted/70 hover:text-foreground"
                    } ${isDragging ? "opacity-40" : ""}`}
                  >
                    {/* Drop indicator line */}
                    {dragId && dropIndex === index && (
                      <span aria-hidden="true" className="absolute inset-x-2 -top-[3px] h-0.5 rounded-full bg-primary" />
                    )}
                    {dragId && dropIndex === config.sections.length && index === config.sections.length - 1 && (
                      <span aria-hidden="true" className="absolute inset-x-2 -bottom-[3px] h-0.5 rounded-full bg-primary" />
                    )}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-primary"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => selectSection(section.id)}
                      className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-2.5 pl-3 text-left text-xs font-medium outline-none ${
                        section.hidden ? "opacity-50" : ""
                      }`}
                    >
                      <span className="relative flex size-4 shrink-0 items-center justify-center">
                        <Icon
                          className={`size-4 transition-opacity ${active ? "text-primary" : "text-muted-foreground"} ${
                            section.locked ? "" : "group-hover:opacity-0"
                          }`}
                        />
                        {!section.locked && (
                          <GripVertical
                            aria-hidden="true"
                            className="absolute size-4 cursor-grab text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                          />
                        )}
                      </span>
                      <span className={`truncate ${section.hidden ? "line-through decoration-foreground/30" : ""}`}>
                        {section.label}
                      </span>
                    </button>

                    {!section.locked && (
                      <div
                        className={`items-center gap-0.5 ${
                          active ? "flex" : "hidden group-focus-within:flex group-hover:flex"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleHidden(section.id)}
                          aria-label={section.hidden ? `Show ${section.label}` : `Hide ${section.label}`}
                          title={section.hidden ? "Show on page" : "Hide from page"}
                          className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                        >
                          {section.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveUp}
                          onClick={() => moveSection(index, -1)}
                          aria-label={`Move ${section.label} up`}
                          className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                        >
                          <ChevronUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={!canMoveDown}
                          onClick={() => moveSection(index, 1)}
                          aria-label={`Move ${section.label} down`}
                          className="flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-25"
                        >
                          <ChevronDown className="size-3.5" />
                        </button>
                      </div>
                    )}
                    {/* Hidden sections keep a small marker even when not hovered */}
                    {section.hidden && !active && (
                      <EyeOff aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground group-hover:hidden group-focus-within:hidden" />
                    )}
                  </li>
                );
              })}
            </ul>
            {hiddenCount > 0 && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 ring-1 ring-amber-600/15">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <EyeOff className="size-3.5 shrink-0" />
                  {hiddenCount} hidden
                </span>
                <button
                  type="button"
                  onClick={showAllHidden}
                  className="cursor-pointer font-semibold text-amber-900 underline-offset-2 hover:underline"
                >
                  Show all
                </button>
              </div>
            )}
          </div>

          {/* Bottom Global Style Controls (Template, Appearance, Font, Background) */}
          <div className="space-y-4 border-t px-4 py-4">
            <div className="space-y-1.5">
              <label htmlFor="builder-template" className="text-xs font-medium text-foreground">
                Template
              </label>
              <NativeSelect
                id="builder-template"
                value={config.template}
                onChange={(e) => updateConfig((p) => ({ ...p, template: e.target.value }))}
                className="h-9 text-xs"
              >
                {TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-foreground">Appearance</span>
              <div className="flex items-center gap-2">
                {ACCENT_SWATCHES.map((swatch) => {
                  const isActive =
                    config.theme.accent.toLowerCase() === swatch.value.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.label}
                      aria-label={`Accent ${swatch.label}`}
                      onClick={() => setTheme({ accent: swatch.value })}
                      style={{ backgroundColor: swatch.value }}
                      className={`flex size-8 cursor-pointer items-center justify-center rounded-lg border transition-all ${
                        isActive
                          ? "scale-105 border-transparent ring-2 ring-primary ring-offset-2 ring-offset-card"
                          : "border-foreground/15 hover:scale-105"
                      }`}
                    >
                      {isActive && (
                        <Check
                          className={`size-3.5 ${
                            swatch.darkText ? "text-[#221c1b]" : "text-white"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
                {/* Any brand color */}
                <label
                  title="Custom color"
                  style={isCustomAccent ? { backgroundColor: config.theme.accent } : undefined}
                  className={`relative flex size-8 cursor-pointer items-center justify-center rounded-lg border transition-all hover:scale-105 ${
                    isCustomAccent
                      ? "scale-105 border-transparent ring-2 ring-primary ring-offset-2 ring-offset-card"
                      : "border-dashed border-foreground/25 text-muted-foreground"
                  }`}
                >
                  <Pipette
                    className={`size-3.5 ${isCustomAccent ? (isLightColor(config.theme.accent) ? "text-[#221c1b]" : "text-white") : ""}`}
                  />
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    value={config.theme.accent}
                    onChange={(e) => setTheme({ accent: e.target.value }, "accent")}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="builder-font" className="text-xs font-medium text-foreground">
                Font
              </label>
              <NativeSelect
                id="builder-font"
                value={config.theme.font}
                onChange={(e) => setTheme({ font: e.target.value })}
                className="h-9 text-xs"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="builder-bg" className="text-xs font-medium text-foreground">
                Page background
              </label>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: config.theme.background }}
                  className="pointer-events-none absolute left-2.5 z-10 size-4 rounded border border-foreground/20"
                />
                <NativeSelect
                  id="builder-bg"
                  value={config.theme.background}
                  onChange={(e) => setTheme({ background: e.target.value })}
                  className="h-9 pl-8 text-xs"
                >
                  {BACKGROUND_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label} ({b.value.toUpperCase()})
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
          </div>
        </aside>

        {/* CENTER PANE: Canvas Toolbar + Live Preview */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#ece8e3]">
          {/* Viewport + Zoom bar right above the preview frame (matching studio layout) */}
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

            <div className="flex items-center gap-2">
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
            <Popover.Root open={zoomOpen} onOpenChange={setZoomOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  aria-label="Preview zoom"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-foreground/[0.08] bg-card/90 px-2.5 text-xs font-medium text-foreground shadow-2xs tabular-nums transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-foreground/15"
                >
                  <span>{zoom === "fit" ? `${resolvedZoom}%` : `${zoom}%`}</span>
                  <ChevronDown
                    className={`size-3.5 text-muted-foreground transition-transform duration-200 ${
                      zoomOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  sideOffset={6}
                  className="z-50 w-40 rounded-xl border border-foreground/[0.08] bg-popover p-1 text-popover-foreground shadow-[0_16px_40px_-14px_rgba(34,28,27,0.22)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                >
                  {ZOOM_OPTIONS.map((opt) => {
                    const active = zoom === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => {
                          setZoom(opt.value);
                          setZoomOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                          active
                            ? "bg-primary/10 font-medium text-primary"
                            : "text-foreground hover:bg-muted"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="size-3.5" />}
                      </button>
                    );
                  })}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
            </div>
          </div>

          <div id="builder-canvas" className="flex-1 overflow-auto px-5 pb-6">
            <PagePreview
              event={event}
              config={config}
              selectedId={previewMode ? null : selectedSection?.id}
              onSelectSection={previewMode ? undefined : (id) => selectSection(id, false)}
              viewport={viewport}
              zoom={zoom}
              onResolvedZoom={setResolvedZoom}
            />
          </div>
        </div>

        {/* RIGHT PANE: Section Inspector */}
        <aside className={`hidden w-[296px] shrink-0 border-l bg-card xl:w-[312px] ${previewMode ? "" : "lg:block"}`}>
          <SectionInspector
            eventId={event.id}
            section={selectedSection}
            onChange={updateSectionData}
            onToggleHidden={() => toggleHidden(selectedSection.id)}
            onDuplicate={() => duplicate(selectedSection.id)}
            onDelete={() => removeSection(selectedSection.id)}
            saveStatus={`Changes save automatically · ${modKey}+Z to undo`}
          />
        </aside>
      </div>

      {/* Bottom Bar — identical shell layout to "Create an event" */}
      <footer className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-4 border-t bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground" aria-live="polite">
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
            {statusText} · {config.sections.length} sections
          </span>
          {saveState === "error" && (
            <button type="button" onClick={runSave} className="cursor-pointer font-medium text-primary hover:underline">
              Retry
            </button>
          )}
        </div>

        <Button
          type="button"
          size="lg"
          disabled={saveState === "saving"}
          onClick={() => leaveTo(`/dashboard/events/${event.id}/form`)}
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
