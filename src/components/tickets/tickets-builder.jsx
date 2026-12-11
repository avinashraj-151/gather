"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Popover } from "radix-ui";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Clock,
  Copy,
  Infinity as InfinityIcon,
  Loader2,
  Lock,
  Minus,
  Plus,
  Ticket,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DatePicker, TimePicker } from "@/components/ui/date-time-picker";
import { saveTicketsAndCapacity } from "@/lib/actions/tickets";
import { formatEventDate } from "@/lib/format";
import {
  buildInitialTicketState,
  combineIstPartsToIso,
  createTicketCategory,
  EVENT_TIMEZONE_LABEL,
  formatWindowStamp,
} from "@/lib/ticket-builder";

const AUTOMATIC_STATES = [
  {
    key: "not_open",
    title: "Not open yet",
    description: "Shown before the registration opening time.",
    icon: Clock,
    iconTone: "text-primary",
  },
  {
    key: "sold_out",
    title: "Sold out",
    description: "Shown when all seats are filled (0 seats left).",
    icon: Ticket,
    iconTone: "text-primary",
  },
  {
    key: "closed",
    title: "Registration closed",
    description: "Shown after the closing time has passed.",
    icon: Lock,
    iconTone: "text-foreground/75",
  },
];

// One colour per category, used for the ticket stub and the seat allocation bar.
const CATEGORY_COLORS = ["#d83b18", "#221c1b", "#c9822b", "#1f5e43", "#2b4cd8", "#8a4fd8", "#0e7490", "#be185d"];
const colorFor = (index) => CATEGORY_COLORS[index % CATEGORY_COLORS.length];

// Quick-add suggestions in the "Add category" menu.
const CATEGORY_PRESETS = [
  { name: "General", description: "Open to everyone", quantity: 100 },
  { name: "Early bird", description: "Limited seats for early sign-ups", quantity: 50 },
  { name: "Student Pass", description: "Valid student ID required at entry", quantity: 50 },
  { name: "VIP", description: "Front-row seating and lounge access", quantity: 20 },
  { name: "Speaker", description: "For speakers and panelists", quantity: 10 },
  { name: "Volunteer", description: "Event crew and volunteers", quantity: 15 },
];

function focusCategoryName(id) {
  setTimeout(() => {
    const input = document.querySelector(`[data-category-name="${id}"]`);
    input?.focus();
    input?.select();
  }, 50);
}

const toInt = (value) => Math.max(0, Number.parseInt(String(value), 10) || 0);

// − [ 100 ] +  number input. Shift-click the buttons to step by 10.
function Stepper({ value, min = 1, max = 100000, onChange, onBlur, label }) {
  const current = toInt(value);
  const step = (dir, e) => onChange(Math.min(max, Math.max(min, current + dir * (e.shiftKey ? 10 : 1))));
  const btn =
    "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="inline-flex h-9 items-center rounded-xl border border-input bg-card px-0.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
      <button type="button" className={btn} disabled={current <= min} onClick={(e) => step(-1, e)} aria-label={`Decrease ${label}`}>
        <Minus className="size-3.5" />
      </button>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value === "" ? "" : toInt(e.target.value))}
        onBlur={onBlur}
        className="w-14 bg-transparent text-center text-sm font-semibold tabular-nums text-foreground outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button type="button" className={btn} disabled={current >= max} onClick={(e) => step(1, e)} aria-label={`Increase ${label}`}>
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

function serializePayload(state) {
  const maxCapNum =
    state.maxCapacity.trim() === "" ? null : Number.parseInt(state.maxCapacity, 10);
  return {
    categories: state.categories.map((c) => ({
      id: c.id,
      name: c.name.trim(),
      description: c.description.trim(),
      quantity: Math.max(1, Number.parseInt(String(c.quantity), 10) || 1),
    })),
    maxCapacity: Number.isFinite(maxCapNum) && maxCapNum > 0 ? maxCapNum : null,
    regStart: combineIstPartsToIso(state.opensDate, state.opensTime, "09:00"),
    regEnd: combineIstPartsToIso(state.closesDate, state.closesTime, "18:00"),
  };
}

function validateState(state) {
  if (!state.categories.length) {
    return "Add at least one ticket category.";
  }
  for (const c of state.categories) {
    if (!c.name.trim()) {
      return "Every ticket category needs a name.";
    }
    const qty = Number.parseInt(String(c.quantity), 10);
    if (!Number.isFinite(qty) || qty < 1) {
      return `"${c.name.trim()}" quantity must be at least 1.`;
    }
    if (qty < (c.registered ?? 0)) {
      return `"${c.name.trim()}" already has ${c.registered} registrations.`;
    }
  }
  if (state.maxCapacity.trim() !== "") {
    const cap = Number.parseInt(state.maxCapacity, 10);
    if (!Number.isFinite(cap) || cap < 1) {
      return "Maximum registrations must be at least 1.";
    }
  }
  const startIso = combineIstPartsToIso(state.opensDate, state.opensTime, "09:00");
  const endIso = combineIstPartsToIso(state.closesDate, state.closesTime, "18:00");
  if (startIso && endIso && new Date(endIso).getTime() <= new Date(startIso).getTime()) {
    return "Closing date and time must be after opening date and time.";
  }
  return null;
}

export function TicketsBuilder({ event, initialCategories = [], seatCounts = [], initialNowIso }) {
  const router = useRouter();
  const initial = useMemo(
    () => buildInitialTicketState(event, initialCategories, seatCounts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [categories, setCategories] = useState(initial.categories);
  const [maxCapacity, setMaxCapacity] = useState(initial.maxCapacity);
  const [opensDate, setOpensDate] = useState(initial.opensDate);
  const [opensTime, setOpensTime] = useState(initial.opensTime);
  const [closesDate, setClosesDate] = useState(initial.closesDate);
  const [closesTime, setClosesTime] = useState(initial.closesTime);

  const [selectedCategoryId, setSelectedCategoryId] = useState(initial.categories[0]?.id ?? null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const capacityLimited = maxCapacity.trim() !== "";
  const [previewStateOverride, setPreviewStateOverride] = useState(null);

  const [saveState, setSaveState] = useState(initial.seededFromDefaults ? "unsaved" : "saved");
  const [saveError, setSaveError] = useState("");

  const accent = event.page_config?.theme?.accent || "#D83B18";

  const currentState = useMemo(
    () => ({ categories, maxCapacity, opensDate, opensTime, closesDate, closesTime }),
    [categories, maxCapacity, opensDate, opensTime, closesDate, closesTime]
  );

  const payload = useMemo(() => serializePayload(currentState), [currentState]);
  const serialized = useMemo(() => JSON.stringify(payload), [payload]);

  const [savedSerialized, setSavedSerialized] = useState(
    initial.seededFromDefaults ? "" : serialized
  );
  const lastSavedRef = useRef(initial.seededFromDefaults ? "" : serialized);
  const latestPayloadRef = useRef(payload);
  const latestSerializedRef = useRef(serialized);
  const latestStateRef = useRef(currentState);
  const saveTimerRef = useRef(null);
  const inflightRef = useRef(null);

  useEffect(() => {
    latestPayloadRef.current = payload;
    latestSerializedRef.current = serialized;
    latestStateRef.current = currentState;
  }, [payload, serialized, currentState]);

  const isDirty = serialized !== savedSerialized;

  const runSave = useCallback(
    async ({ notifyInvalid = false } = {}) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      const validationMsg = validateState(latestStateRef.current);
      if (validationMsg) {
        setSaveState("error");
        setSaveError(validationMsg);
        if (notifyInvalid) toast.error(validationMsg);
        return false;
      }

      const snapshot = latestSerializedRef.current;
      const snapshotPayload = latestPayloadRef.current;
      if (snapshot === lastSavedRef.current && !inflightRef.current) {
        setSaveState("saved");
        return true;
      }

      setSaveState("saving");
      setSaveError("");

      const promise = saveTicketsAndCapacity(event.id, snapshotPayload);
      inflightRef.current = promise;
      const result = await promise;
      if (inflightRef.current === promise) inflightRef.current = null;

      if (result?.error) {
        setSaveState("error");
        setSaveError(result.error);
        toast.error(result.error);
        return false;
      }

      lastSavedRef.current = snapshot;
      setSavedSerialized(snapshot);
      setSaveState(latestSerializedRef.current === snapshot ? "saved" : "unsaved");
      return true;
    },
    [event.id]
  );

  // Debounced autosave whenever user makes valid edits
  const scheduleAutosave = useCallback(() => {
    setSaveState("unsaved");
    setSaveError("");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      if (!validateState(latestStateRef.current)) {
        runSave();
      }
    }, 1000);
  }, [runSave]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  // Warn before closing tab with unsaved edits
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  // Cmd/Ctrl+S manual save shortcut
  const saveNowRef = useRef(null);
  const saveNow = useCallback(async () => {
    const ok = await runSave({ notifyInvalid: true });
    if (ok) toast.success("Tickets & capacity saved");
  }, [runSave]);

  useEffect(() => {
    saveNowRef.current = saveNow;
  }, [saveNow]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveNowRef.current?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const leaveTo = async (href) => {
    if (isDirty || saveState === "saving") {
      const ok = await runSave({ notifyInvalid: true });
      if (!ok) return;
    }
    router.push(href);
  };

  // --- Category mutations ---
  const updateCategory = (id, patch) => {
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    scheduleAutosave();
  };

  const addCategory = () => {
    if (categories.length >= 20) {
      toast.error("You can add up to 20 ticket categories.");
      return;
    }
    const created = createTicketCategory({
      name: "",
      description: "",
      quantity: 25,
    });
    setCategories((prev) => [...prev, created]);
    setSelectedCategoryId(created.id);
    setAddMenuOpen(false);
    scheduleAutosave();
    focusCategoryName(created.id);
  };

  const addPreset = (preset) => {
    if (categories.length >= 20) {
      toast.error("You can add up to 20 ticket categories.");
      return;
    }
    const created = createTicketCategory({ ...preset });
    setCategories((prev) => [...prev, created]);
    setSelectedCategoryId(created.id);
    setAddMenuOpen(false);
    scheduleAutosave();
    focusCategoryName(created.id);
  };

  const duplicateCategory = (cat) => {
    if (categories.length >= 20) {
      toast.error("You can add up to 20 ticket categories.");
      return;
    }
    const copy = createTicketCategory({
      name: `${cat.name || "Category"} (copy)`.slice(0, 60),
      description: cat.description,
      quantity: toInt(cat.quantity) || 1,
    });
    const index = categories.findIndex((c) => c.id === cat.id);
    const next = [...categories];
    next.splice(index + 1, 0, copy);
    setCategories(next);
    setSelectedCategoryId(copy.id);
    scheduleAutosave();
  };

  const moveCategory = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    [next[index], next[target]] = [next[target], next[index]];
    setCategories(next);
    scheduleAutosave();
  };

  // Window shortcuts
  const eventStartTime = (event.start_time || "09:00").slice(0, 5);
  const setOpenNow = () => {
    setOpensDate("");
    setOpensTime("09:00");
    scheduleAutosave();
  };
  const closeAtEventStart = () => {
    if (!event.event_date) return;
    setClosesDate(event.event_date);
    setClosesTime(eventStartTime);
    scheduleAutosave();
  };
  const closeDayBefore = () => {
    if (!event.event_date) return;
    const [y, m, d] = event.event_date.split("-").map(Number);
    const prev = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
    setClosesDate(prev);
    setClosesTime("23:59");
    scheduleAutosave();
  };

  const removeCategory = (cat) => {
    if (categories.length <= 1) {
      toast.error("At least one ticket category is required.");
      return;
    }
    if ((cat.registered ?? 0) > 0) {
      toast.error(`"${cat.name || "This category"}" already has registrations and can't be deleted.`);
      return;
    }
    const next = categories.filter((c) => c.id !== cat.id);
    setCategories(next);
    if (selectedCategoryId === cat.id) {
      setSelectedCategoryId(next[0]?.id ?? null);
    }
    scheduleAutosave();
  };

  const handleCapacityChange = (val) => {
    const digitsOnly = val.replace(/[^\d]/g, "");
    setMaxCapacity(digitsOnly);
    scheduleAutosave();
  };

  const handleOpensDate = (val) => {
    setOpensDate(val);
    if (val && !opensTime) setOpensTime("09:00");
    scheduleAutosave();
  };

  const handleOpensTime = (val) => {
    setOpensTime(val);
    scheduleAutosave();
  };

  const handleClosesDate = (val) => {
    setClosesDate(val);
    if (val && !closesTime) setClosesTime("18:00");
    scheduleAutosave();
  };

  const handleClosesTime = (val) => {
    setClosesTime(val);
    scheduleAutosave();
  };

  const clearWindow = () => {
    setOpensDate("");
    setOpensTime("09:00");
    setClosesDate("");
    setClosesTime("18:00");
    scheduleAutosave();
  };

  // --- Derived totals & live preview calculations ---
  const totalCategorySeats = categories.reduce(
    (sum, c) => sum + Math.max(0, Number.parseInt(String(c.quantity), 10) || 0),
    0
  );
  const totalRegistered = categories.reduce((sum, c) => sum + (c.registered ?? 0), 0);
  const parsedMaxCap =
    maxCapacity.trim() === "" ? null : Number.parseInt(maxCapacity, 10) || null;
  const effectiveCapacity =
    parsedMaxCap != null ? Math.min(parsedMaxCap, totalCategorySeats) : totalCategorySeats;
  const effectiveRemaining = Math.max(0, effectiveCapacity - totalRegistered);

  const windowError = useMemo(() => {
    const startIso = combineIstPartsToIso(opensDate, opensTime, "09:00");
    const endIso = combineIstPartsToIso(closesDate, closesTime, "18:00");
    if (startIso && endIso && new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      return "Closing time must be after opening time.";
    }
    return "";
  }, [opensDate, opensTime, closesDate, closesTime]);

  // Compute natural live registration state (using deterministic initialNowIso so SSR matches)
  const liveAutoState = useMemo(() => {
    const nowMs = new Date(initialNowIso).getTime();
    const startIso = combineIstPartsToIso(opensDate, opensTime, "09:00");
    const endIso = combineIstPartsToIso(closesDate, closesTime, "18:00");
    if (startIso && nowMs < new Date(startIso).getTime()) return "not_open";
    if (endIso && nowMs > new Date(endIso).getTime()) return "closed";
    if (effectiveRemaining <= 0) return "sold_out";
    return "open";
  }, [initialNowIso, opensDate, opensTime, closesDate, closesTime, effectiveRemaining]);

  const activePreviewState = previewStateOverride ?? liveAutoState;
  const opensStamp = formatWindowStamp(opensDate, opensTime, "09:00");
  const closesStamp = formatWindowStamp(closesDate, closesTime, "18:00");
  const activeCatId = categories.some((c) => c.id === selectedCategoryId)
    ? selectedCategoryId
    : categories[0]?.id ?? null;

  const statusText =
    saveState === "saving"
      ? "Saving changes…"
      : saveState === "error"
        ? saveError || "Couldn't save"
        : isDirty
          ? "Unsaved changes"
          : "All changes saved";

  return (
    <div className="flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-background lg:h-svh">
      {/* Top Bar — identical shell layout across Create, Design, Form, and Tickets */}
      <header className="z-20 shrink-0 border-b bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 sm:grid-cols-[1fr_auto_1fr]">
          <Button
            type="button"
            onClick={() => leaveTo(`/dashboard/events/${event.id}/form`)}
            variant="outline"
            className="group h-9 justify-self-start rounded-full border-foreground/10 bg-card px-3.5 text-sm font-medium text-foreground shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            <ArrowLeft
              data-icon="inline-start"
              className="transition-transform duration-200 ease-out group-hover:-translate-x-0.5"
            />
            Back to form
          </Button>

          <div className="col-span-2 order-last text-center sm:col-span-1 sm:order-none">
            <h1 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">
              Tickets &amp; capacity
            </h1>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={saveNow}
            className="h-9 justify-self-end rounded-full border-foreground/10 bg-card px-4 text-sm font-medium shadow-[0_1px_2px_rgba(34,28,27,0.05)] transition-all hover:border-foreground/20 hover:bg-muted/60"
          >
            {saveState === "saving" && <Loader2 className="animate-spin" data-icon="inline-start" />}
            Save draft
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-[1160px]">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_390px]">
            {/* LEFT COLUMN: Configuration cards */}
            <div className="space-y-5">
              {/* Free registration notice */}
              <div className="flex items-center gap-2.5 rounded-2xl border border-primary/15 bg-primary/[0.06] px-4 py-3 text-sm text-foreground/90">
                <Ticket className="size-4 shrink-0 text-primary" />
                <span>
                  All registrations are free. Ticket categories control access and capacity.
                </span>
              </div>

              {/* Ticket categories card */}
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                      Ticket categories
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Each category has its own seat limit. Attendees pick one when they register.
                    </p>
                  </div>
                  <Popover.Root open={addMenuOpen} onOpenChange={setAddMenuOpen}>
                    <Popover.Trigger asChild>
                      <button
                        type="button"
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-primary/35 bg-card px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary/[0.05]"
                      >
                        <Plus className="size-3.5" />
                        Add category
                        <ChevronDown className={`size-3.5 transition-transform ${addMenuOpen ? "rotate-180" : ""}`} />
                      </button>
                    </Popover.Trigger>
                    <Popover.Portal>
                      <Popover.Content
                        align="end"
                        sideOffset={6}
                        className="z-50 w-72 rounded-2xl border border-foreground/[0.08] bg-popover p-1.5 shadow-[0_18px_44px_-14px_rgba(34,28,27,0.22)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
                      >
                        <button
                          type="button"
                          onClick={addCategory}
                          className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium hover:bg-muted"
                        >
                          <Plus className="size-4 text-primary" /> Blank category
                        </button>
                        <p className="mt-1 border-t px-2.5 pt-2.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                          Suggestions
                        </p>
                        {CATEGORY_PRESETS.map((preset) => {
                          const exists = categories.some(
                            (c) => c.name.trim().toLowerCase() === preset.name.toLowerCase()
                          );
                          return (
                            <button
                              key={preset.name}
                              type="button"
                              disabled={exists}
                              onClick={() => addPreset(preset)}
                              className="flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left hover:bg-muted disabled:cursor-default disabled:opacity-45 disabled:hover:bg-transparent"
                            >
                              <Ticket className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2 text-sm font-medium">
                                  {preset.name}
                                  <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
                                    {exists ? "Added" : `${preset.quantity} seats`}
                                  </span>
                                </span>
                                <span className="block truncate text-[11px] text-muted-foreground">
                                  {preset.description}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </Popover.Content>
                    </Popover.Portal>
                  </Popover.Root>
                </div>

                {/* Seat allocation bar: each category's share of the total */}
                {totalCategorySeats > 0 && (
                  <div className="mt-5">
                    <div className="relative flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
                      {categories.map((cat, index) => {
                        const qty = toInt(cat.quantity);
                        if (!qty) return null;
                        return (
                          <span
                            key={cat.id}
                            title={`${cat.name || "Untitled"}: ${qty} seats`}
                            style={{ width: `${(qty / totalCategorySeats) * 100}%`, backgroundColor: colorFor(index) }}
                            className="h-full transition-[width] duration-300 first:rounded-l-full last:rounded-r-full"
                          />
                        );
                      })}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      {categories.map((cat, index) => (
                        <span key={cat.id} className="inline-flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{ backgroundColor: colorFor(index) }} />
                          {cat.name.trim() || "Untitled"}
                          <span className="tabular-nums">
                            {totalCategorySeats ? Math.round((toInt(cat.quantity) / totalCategorySeats) * 100) : 0}%
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <ol className="mt-5 space-y-3">
                  {categories.map((cat, index) => {
                    const lockedDelete = categories.length <= 1 || (cat.registered ?? 0) > 0;
                    const deleteTitle =
                      (cat.registered ?? 0) > 0
                        ? `Can't delete: ${cat.registered} already registered`
                        : categories.length <= 1
                          ? "At least one category is required"
                          : `Delete ${cat.name || "category"}`;
                    const qty = toInt(cat.quantity);
                    const registered = cat.registered ?? 0;
                    const fill = qty ? Math.min(100, (registered / qty) * 100) : 0;
                    const nameMissing = !cat.name.trim();
                    const color = colorFor(index);

                    return (
                      <li
                        key={cat.id}
                        onFocusCapture={() => setSelectedCategoryId(cat.id)}
                        className={`group relative flex overflow-hidden rounded-2xl border bg-background/40 transition-all ${
                          activeCatId === cat.id
                            ? "border-foreground/20 shadow-[0_6px_20px_-12px_rgba(34,28,27,0.25)]"
                            : "border-foreground/[0.08] hover:border-foreground/15"
                        }`}
                      >
                        {/* Ticket stub with perforation */}
                        <div
                          style={{ backgroundColor: color }}
                          className="relative flex w-12 shrink-0 flex-col items-center justify-center gap-1 text-white"
                        >
                          <Ticket className="size-4" />
                          <span className="text-[10px] font-semibold tabular-nums opacity-80">#{index + 1}</span>
                          <span className="absolute inset-y-2 -right-px border-r-2 border-dashed border-card" />
                        </div>

                        <div className="min-w-0 flex-1 p-3.5 sm:p-4">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <input
                                type="text"
                                data-category-name={cat.id}
                                value={cat.name}
                                maxLength={60}
                                placeholder="Category name, e.g. General"
                                aria-label="Category name"
                                aria-invalid={nameMissing || undefined}
                                onChange={(e) => updateCategory(cat.id, { name: e.target.value })}
                                className="h-8 w-full rounded-lg border border-transparent bg-transparent px-2 -ml-2 text-[15px] font-semibold tracking-tight text-foreground outline-none transition-colors placeholder:font-normal placeholder:text-muted-foreground/60 hover:border-input focus:border-primary focus:bg-card focus:ring-2 focus:ring-primary/15 aria-invalid:border-destructive/50"
                              />
                              <input
                                type="text"
                                value={cat.description}
                                maxLength={160}
                                placeholder="Who is this ticket for? (optional)"
                                aria-label="Category description"
                                onChange={(e) => updateCategory(cat.id, { description: e.target.value })}
                                className="h-7 w-full rounded-lg border border-transparent bg-transparent px-2 -ml-2 text-xs text-muted-foreground outline-none transition-colors placeholder:text-muted-foreground/50 hover:border-input focus:border-primary focus:bg-card focus:text-foreground focus:ring-2 focus:ring-primary/15"
                              />
                            </div>

                            <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => moveCategory(index, -1)}
                                aria-label={`Move ${cat.name || "category"} up`}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                              >
                                <ChevronUp className="size-4" />
                              </button>
                              <button
                                type="button"
                                disabled={index === categories.length - 1}
                                onClick={() => moveCategory(index, 1)}
                                aria-label={`Move ${cat.name || "category"} down`}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                              >
                                <ChevronDown className="size-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicateCategory(cat)}
                                aria-label={`Duplicate ${cat.name || "category"}`}
                                title="Duplicate"
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                              >
                                <Copy className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={lockedDelete}
                                onClick={() => removeCategory(cat)}
                                title={deleteTitle}
                                aria-label={deleteTitle}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-30"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-dashed border-foreground/10 pt-3">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-muted-foreground">Seats</span>
                              <Stepper
                                label={`${cat.name || "Category"} seats`}
                                value={cat.quantity}
                                min={Math.max(1, registered)}
                                onChange={(quantity) => updateCategory(cat.id, { quantity })}
                                onBlur={() => {
                                  const minQty = Math.max(1, registered);
                                  if (toInt(cat.quantity) < minQty) updateCategory(cat.id, { quantity: minQty });
                                }}
                              />
                            </div>
                            <span className="inline-flex h-6 items-center rounded-full bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-700">
                              Free
                            </span>
                            <div className="ml-auto min-w-[140px] flex-1 sm:max-w-[200px]">
                              <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
                                <span>{registered} registered</span>
                                <span>{Math.max(0, qty - registered)} left</span>
                              </div>
                              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full transition-[width] duration-300"
                                  style={{ width: `${fill}%`, backgroundColor: color }}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    <strong className="font-semibold text-foreground tabular-nums">{totalCategorySeats}</strong>{" "}
                    {totalCategorySeats === 1 ? "seat" : "seats"} across {categories.length}{" "}
                    {categories.length === 1 ? "category" : "categories"}
                    {totalRegistered > 0 && ` · ${totalRegistered} already registered`}
                  </span>
                  <span className="text-[11px]">Tip: Shift-click + or − to change by 10</span>
                </div>
              </section>

              {/* Event capacity card */}
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                      Limit total registrations
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Useful when the venue holds fewer people than all categories combined.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={capacityLimited}
                    aria-label="Limit total registrations"
                    onClick={() => {
                      setMaxCapacity(capacityLimited ? "" : String(totalCategorySeats));
                      scheduleAutosave();
                    }}
                    className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ${
                      capacityLimited ? "bg-primary" : "bg-foreground/15"
                    }`}
                  >
                    <span
                      className={`block size-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                        capacityLimited ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {capacityLimited ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <label htmlFor="event-max-capacity" className="text-sm font-medium text-foreground/90">
                      Maximum registrations
                    </label>
                    <input
                      id="event-max-capacity"
                      type="number"
                      min={Math.max(1, totalRegistered)}
                      max={1000000}
                      value={maxCapacity}
                      placeholder={String(totalCategorySeats)}
                      onChange={(e) => handleCapacityChange(e.target.value)}
                      className="h-9 w-28 rounded-xl border border-input bg-card px-3 text-sm font-semibold tabular-nums text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                    {parsedMaxCap != null && parsedMaxCap !== totalCategorySeats && (
                      <span className="text-xs text-muted-foreground">
                        {parsedMaxCap > totalCategorySeats
                          ? `Higher than your ${totalCategorySeats} category seats, so categories are the real limit.`
                          : `Registration stops at ${parsedMaxCap}, even though categories have ${totalCategorySeats} seats.`}{" "}
                        <button
                          type="button"
                          onClick={() => {
                            setMaxCapacity(String(totalCategorySeats));
                            scheduleAutosave();
                          }}
                          className="cursor-pointer font-medium text-primary hover:underline"
                        >
                          Match {totalCategorySeats}
                        </button>
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 flex items-center gap-2 rounded-xl bg-muted/65 px-3.5 py-2.5 text-xs text-muted-foreground">
                    <InfinityIcon className="size-4 shrink-0" />
                    No overall limit. The event holds up to {totalCategorySeats} people (the category total).
                  </p>
                )}
              </section>

              {/* Registration window card */}
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                    Registration window
                  </h2>
                  {(opensDate || closesDate) && (
                    <button
                      type="button"
                      onClick={clearWindow}
                      className="cursor-pointer text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Clear dates
                    </button>
                  )}
                </div>

                {/* One-click shortcuts */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[
                    { key: "open", label: "Open now", active: !opensDate },
                    {
                      key: "start",
                      label: "Close when event starts",
                      active: closesDate === event.event_date && closesTime === eventStartTime,
                    },
                    { key: "before", label: "Close the day before", active: false },
                  ].map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() =>
                        chip.key === "open" ? setOpenNow() : chip.key === "start" ? closeAtEventStart() : closeDayBefore()
                      }
                      disabled={chip.key !== "open" && !event.event_date}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-40 ${
                        chip.active
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-foreground/10 text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                      }`}
                    >
                      {chip.active && <CircleCheck className="size-3" />}
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="reg-opens-date" className="text-xs font-medium text-foreground">
                      Opens on
                    </label>
                    <DatePicker
                      id="reg-opens-date"
                      value={opensDate}
                      onChange={handleOpensDate}
                      minDate="2020-01-01"
                      placeholder="Opens immediately"
                      invalid={Boolean(windowError)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-opens-time" className="text-xs font-medium text-foreground">
                      Start time
                    </label>
                    <TimePicker
                      id="reg-opens-time"
                      value={opensTime}
                      onChange={handleOpensTime}
                      placeholder="09:00 AM"
                      invalid={Boolean(windowError)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-closes-date" className="text-xs font-medium text-foreground">
                      Closes on
                    </label>
                    <DatePicker
                      id="reg-closes-date"
                      value={closesDate}
                      onChange={handleClosesDate}
                      minDate={opensDate || "2020-01-01"}
                      placeholder="No closing date"
                      invalid={Boolean(windowError)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="reg-closes-time" className="text-xs font-medium text-foreground">
                      End time
                    </label>
                    <TimePicker
                      id="reg-closes-time"
                      value={closesTime}
                      onChange={handleClosesTime}
                      minTime={opensDate && closesDate === opensDate ? opensTime : undefined}
                      placeholder="06:00 PM"
                      invalid={Boolean(windowError)}
                    />
                  </div>
                </div>

                {windowError && (
                  <p className="mt-2.5 text-xs font-medium text-destructive">{windowError}</p>
                )}

                {/* Timeline: opens → closes → event day */}
                <div className="mt-5 rounded-xl border border-foreground/[0.06] bg-background/60 px-4 py-3.5">
                  <div className="relative grid grid-cols-3 text-center">
                    <span className="absolute top-[7px] right-[16.6%] left-[16.6%] h-px bg-foreground/15" />
                    {[
                      { label: "Opens", value: opensStamp || "Immediately", done: !opensDate || liveAutoState !== "not_open" },
                      { label: "Closes", value: closesStamp || "When full", done: liveAutoState === "closed" },
                      { label: "Event day", value: formatEventDate(event.event_date), done: false },
                    ].map((step) => (
                      <div key={step.label} className="relative flex flex-col items-center gap-1.5">
                        <span
                          className={`relative z-10 size-3.5 rounded-full border-2 ${
                            step.done ? "border-primary bg-primary" : "border-foreground/25 bg-card"
                          }`}
                        />
                        <span className="text-[11px] font-semibold text-foreground">{step.label}</span>
                        <span className="text-[11px] text-muted-foreground tabular-nums">{step.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="mt-3 text-xs text-muted-foreground">Times are in {EVENT_TIMEZONE_LABEL}</p>

                <div className="mt-4 flex items-center gap-2 rounded-xl bg-muted/65 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <Lock className="size-3.5 shrink-0 text-foreground/60" />
                  <span>
                    Registration closes automatically when the event is full or the end date passes.
                  </span>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Sticky Public page preview + Automatic states */}
            <aside className="space-y-5 lg:sticky lg:top-0">
              {/* Public page preview */}
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                      Public page preview
                    </h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      What attendees will see.
                    </p>
                  </div>
                  {previewStateOverride && (
                    <button
                      type="button"
                      onClick={() => setPreviewStateOverride(null)}
                      className="cursor-pointer rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/15"
                    >
                      Live view
                    </button>
                  )}
                </div>

                <div className="mt-4 rounded-2xl border border-foreground/[0.08] bg-background/55 p-4">
                  <p
                    style={{ color: accent }}
                    className="text-[10px] font-semibold tracking-[0.16em] uppercase"
                  >
                    {event.organizer_name || event.name}
                  </p>
                  <h3 className="mt-1 font-heading text-lg font-bold tracking-tight text-foreground">
                    {event.name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5 shrink-0" />
                    <span>{formatEventDate(event.event_date)}</span>
                  </p>

                  {/* Ticket selector preview */}
                  <div className="mt-4 space-y-2" role="radiogroup" aria-label="Ticket preview">
                    {categories.map((cat) => {
                      const isSelected = activeCatId === cat.id;
                      const qty = Math.max(0, Number.parseInt(String(cat.quantity), 10) || 0);
                      const catLeft =
                        activePreviewState === "sold_out"
                          ? 0
                          : Math.max(0, qty - (cat.registered ?? 0));

                      return (
                        <button
                          key={cat.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setSelectedCategoryId(cat.id)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                            isSelected
                              ? "border-primary bg-primary/[0.04]"
                              : "border-foreground/[0.08] bg-card hover:border-foreground/20"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex size-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                                isSelected ? "border-primary bg-primary" : "border-muted-foreground/40"
                              }`}
                            >
                              {isSelected && <span className="size-1.5 rounded-full bg-white" />}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-semibold text-foreground">
                                {cat.name.trim() || "Untitled category"}
                              </span>
                              <span className="block truncate text-[11px] text-muted-foreground">
                                Free
                              </span>
                            </span>
                          </span>

                          <span
                            className={`shrink-0 text-xs tabular-nums ${
                              catLeft === 0
                                ? "font-medium text-muted-foreground/70"
                                : "text-muted-foreground"
                            }`}
                          >
                            {catLeft === 0 ? "Sold out" : `${catLeft} ${catLeft === 1 ? "seat" : "seats"} left`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Seats & registration window summary */}
                  <div className="mt-4 border-t border-border/70 pt-3">
                    <p className="text-xs font-semibold tabular-nums text-foreground">
                      {activePreviewState === "sold_out"
                        ? "0 seats remaining"
                        : `${effectiveRemaining} ${effectiveRemaining === 1 ? "seat" : "seats"} remaining`}
                    </p>

                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <CalendarDays className="size-3 shrink-0" />
                      <span>
                        {activePreviewState === "not_open"
                          ? opensStamp
                            ? `Registration opens ${opensStamp}.`
                            : "Registration opens soon."
                          : activePreviewState === "closed"
                            ? closesStamp
                              ? `Registration closed on ${closesStamp}.`
                              : "Registration window has ended."
                            : activePreviewState === "sold_out"
                              ? "All seats have been claimed."
                              : closesStamp
                                ? `Registration closes ${closesStamp}.`
                                : "Open for registration now."}
                      </span>
                    </p>

                    {activePreviewState === "open" ? (
                      <div
                        style={{ backgroundColor: accent }}
                        className="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-white shadow-xs"
                      >
                        Register for free
                        <ArrowRight className="size-3.5" />
                      </div>
                    ) : (
                      <div className="mt-3 flex h-9 w-full items-center justify-center rounded-xl bg-muted text-xs font-medium text-muted-foreground">
                        {activePreviewState === "not_open"
                          ? "Registration not open yet"
                          : activePreviewState === "sold_out"
                            ? "Sold out"
                            : "Registration closed"}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Automatic states */}
              <section className="rounded-2xl border border-foreground/[0.08] bg-card p-5 shadow-[0_1px_2px_rgba(34,28,27,0.03)] sm:p-6">
                <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
                  Automatic states
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">Click one to preview it above.</p>
                <div className="mt-3.5 space-y-2">
                  {AUTOMATIC_STATES.map((st) => {
                    const Icon = st.icon;
                    const active = previewStateOverride === st.key;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() =>
                          setPreviewStateOverride((prev) => (prev === st.key ? null : st.key))
                        }
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                          active
                            ? "border-primary/40 bg-primary/[0.05]"
                            : "border-transparent hover:border-foreground/[0.08] hover:bg-muted/45"
                        }`}
                      >
                        <Icon className={`mt-0.5 size-4 shrink-0 ${st.iconTone}`} />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                            {st.title}
                            {liveAutoState === st.key && (
                              <span className="rounded-full bg-amber-500/15 px-1.5 py-px text-[10px] font-medium text-amber-800">
                                Now
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                            {st.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </aside>
          </div>
        </div>
      </div>

      {/* Bottom Bar — identical shell layout across Create, Design, Form, and Tickets */}
      <footer className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-4 border-t bg-background/90 px-5 py-3 backdrop-blur-md sm:px-8">
        <div
          className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground"
          aria-live="polite"
        >
          <span
            className={`size-2 rounded-full ${
              saveState === "saved" && !isDirty
                ? "bg-emerald-600"
                : saveState === "error"
                  ? "bg-destructive"
                  : "animate-pulse bg-primary"
            }`}
          />
          <span>
            {statusText} · {categories.length} {categories.length === 1 ? "category" : "categories"}{" "}
            · {effectiveCapacity} {effectiveCapacity === 1 ? "seat" : "seats"}
          </span>
          {saveState === "error" && (
            <button
              type="button"
              onClick={() => runSave({ notifyInvalid: true })}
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
          onClick={() => leaveTo(`/dashboard/events/${event.id}/publish`)}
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
