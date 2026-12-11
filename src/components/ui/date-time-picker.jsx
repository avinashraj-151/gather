"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Popover } from "radix-ui";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatEventDate, formatEventTime } from "@/lib/format";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toIsoDate(year, monthIndex, day) {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

function parseIsoDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return { year: y, month: m - 1, day: d };
}

function getLocalTodayIso() {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function buildMonthCells(year, month) {
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const prevDate = new Date(year, month - 1, daysInPrevMonth - i);
    cells.push({
      iso: toIsoDate(prevDate.getFullYear(), prevDate.getMonth(), prevDate.getDate()),
      day: prevDate.getDate(),
      inMonth: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ iso: toIsoDate(year, month, d), day: d, inMonth: true });
  }
  const trailing = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
  for (let d = 1; d <= trailing; d++) {
    const nextDate = new Date(year, month + 1, d);
    cells.push({
      iso: toIsoDate(nextDate.getFullYear(), nextDate.getMonth(), nextDate.getDate()),
      day: nextDate.getDate(),
      inMonth: false,
    });
  }
  return cells;
}

export function DatePicker({
  id,
  value = "",
  onChange,
  minDate,
  placeholder = "Pick a date",
  invalid = false,
  className,
}) {
  const [open, setOpen] = useState(false);
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const effectiveMin = minDate ?? todayIso;

  const initialParsed = parseIsoDate(value) ?? parseIsoDate(effectiveMin) ?? parseIsoDate(todayIso);
  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.month);

  const handleOpenChange = (nextOpen) => {
    if (nextOpen) {
      const target = parseIsoDate(value) ?? parseIsoDate(effectiveMin) ?? parseIsoDate(todayIso);
      setViewYear(target.year);
      setViewMonth(target.month);
    }
    setOpen(nextOpen);
  };

  const cells = useMemo(() => buildMonthCells(viewYear, viewMonth), [viewYear, viewMonth]);

  const minParsed = parseIsoDate(effectiveMin);
  const canGoPrev =
    !minParsed || viewYear > minParsed.year || (viewYear === minParsed.year && viewMonth > minParsed.month);

  const goPrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (iso) => {
    onChange(iso);
    setOpen(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          data-invalid={invalid || undefined}
          className={cn(
            "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-sm transition-[color,box-shadow,border-color] outline-none",
            "hover:border-foreground/25 focus-visible:border-foreground/50 focus-visible:ring-3 focus-visible:ring-foreground/10",
            "data-[invalid=true]:border-destructive data-[invalid=true]:ring-3 data-[invalid=true]:ring-destructive/20",
            "data-[state=open]:border-foreground/50 data-[state=open]:ring-3 data-[state=open]:ring-foreground/10",
            className
          )}
        >
          <span className={cn("truncate tabular-nums", value ? "text-foreground" : "text-muted-foreground")}>
            {value ? formatEventDate(value) : placeholder}
          </span>
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          className="z-50 w-[300px] rounded-2xl border border-foreground/[0.08] bg-popover p-4 text-popover-foreground shadow-[0_20px_50px_-14px_rgba(34,28,27,0.24)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2"
        >
          {/* Month navigation */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={goPrevMonth}
              disabled={!canGoPrev}
              aria-label="Previous month"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-transparent text-foreground/75 transition-colors hover:border-foreground/10 hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <ChevronLeft className="size-4" />
            </button>

            <span className="font-heading text-sm font-semibold tracking-tight text-foreground">
              {MONTHS[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="flex size-8 cursor-pointer items-center justify-center rounded-full border border-transparent text-foreground/75 transition-colors hover:border-foreground/10 hover:bg-muted hover:text-foreground"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="mt-3 grid grid-cols-7 text-center">
            {WEEKDAYS.map((day) => (
              <span key={day} className="py-1 text-[11px] font-medium text-muted-foreground">
                {day}
              </span>
            ))}
          </div>

          {/* Days grid */}
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const disabled = Boolean(effectiveMin && cell.iso < effectiveMin);
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => selectDate(cell.iso)}
                  aria-pressed={isSelected}
                  className={cn(
                    "relative flex h-9 w-full items-center justify-center rounded-xl text-sm tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    disabled
                      ? "cursor-not-allowed text-muted-foreground/30"
                      : isSelected
                        ? "cursor-pointer bg-primary font-semibold text-primary-foreground shadow-xs"
                        : isToday
                          ? "cursor-pointer bg-muted font-semibold text-foreground ring-1 ring-foreground/15 hover:bg-muted/80"
                          : cell.inMonth
                            ? "cursor-pointer text-foreground hover:bg-muted"
                            : "cursor-pointer text-muted-foreground/55 hover:bg-muted/70"
                  )}
                >
                  {cell.day}
                  {isToday && !isSelected && (
                    <span className="absolute bottom-1 size-1 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Footer actions */}
          <div className="mt-3 flex items-center justify-between border-t border-border/80 pt-2.5">
            <button
              type="button"
              disabled={!value}
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="cursor-pointer text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => selectDate(todayIso)}
              className="cursor-pointer rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              Today
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

// ---------- Time Picker (Custom 3-column dial) ----------

function toMinutes(hhmm) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm || "")) return null;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function parse12Hour(hhmm, fallbackMinutes = 10 * 60) {
  const mins = toMinutes(hhmm) ?? fallbackMinutes;
  const normalized = ((mins % (24 * 60)) + 24 * 60) % (24 * 60);
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  return {
    hour12: h24 % 12 === 0 ? 12 : h24 % 12,
    minute: m,
    period: h24 >= 12 ? "PM" : "AM",
  };
}

function to24Hour(hour12, minute, period) {
  let h24 = hour12 % 12;
  if (period === "PM") h24 += 12;
  return `${pad2(h24)}:${pad2(minute)}`;
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const ALL_MINUTES = Array.from({ length: 60 }, (_, i) => i);

export function TimePicker({
  id,
  value = "",
  onChange,
  minTime,
  placeholder = "Pick a time",
  invalid = false,
  className,
}) {
  const [open, setOpen] = useState(false);
  const hourListRef = useRef(null);
  const minListRef = useRef(null);

  const minMinutes = toMinutes(minTime);
  const fallbackMinutes = minMinutes !== null ? minMinutes + 60 : 10 * 60;
  const parsed = parse12Hour(value, fallbackMinutes);

  // Center the active/suggested hour and minute inside their columns only when opening.
  useEffect(() => {
    if (!open) return;
    const rafId = requestAnimationFrame(() => {
      const hrEl = hourListRef.current?.querySelector(`[data-hr="${parsed.hour12}"]`);
      const minEl = minListRef.current?.querySelector(`[data-min="${parsed.minute}"]`);
      hrEl?.scrollIntoView({ block: "center" });
      minEl?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(rafId);
    // Intentionally only auto-scroll when the popover opens so clicking never jumps under the cursor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const updateTime = (nextHour, nextMinute, nextPeriod) => {
    onChange(to24Hour(nextHour, nextMinute, nextPeriod));
  };

  const setNow = () => {
    const now = new Date();
    const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    onChange(hhmm);
    const p = parse12Hour(hhmm);
    requestAnimationFrame(() => {
      hourListRef.current?.querySelector(`[data-hr="${p.hour12}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      minListRef.current?.querySelector(`[data-min="${p.minute}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          data-invalid={invalid || undefined}
          className={cn(
            "flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-sm transition-[color,box-shadow,border-color] outline-none",
            "hover:border-foreground/25 focus-visible:border-foreground/50 focus-visible:ring-3 focus-visible:ring-foreground/10",
            "data-[invalid=true]:border-destructive data-[invalid=true]:ring-3 data-[invalid=true]:ring-destructive/20",
            "data-[state=open]:border-foreground/50 data-[state=open]:ring-3 data-[state=open]:ring-foreground/10",
            className
          )}
        >
          <span className={cn("truncate tabular-nums", value ? "text-foreground" : "text-muted-foreground")}>
            {value ? formatEventTime(value) : placeholder}
          </span>
          <Clock className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          className="z-50 w-[264px] overflow-hidden rounded-2xl border border-foreground/[0.08] bg-popover text-popover-foreground shadow-[0_20px_50px_-14px_rgba(34,28,27,0.24)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2"
        >
          {/* Live selected time readout */}
          <div className="flex items-center justify-between border-b border-border/80 px-4 py-3">
            <span className="font-heading text-sm font-bold tracking-tight text-foreground tabular-nums">
              {value ? formatEventTime(value) : "Select time"}
            </span>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="cursor-pointer text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                Clear
              </button>
            )}
          </div>

          {/* Aligned 3-column dial */}
          <div className="p-3">
            <div className="mb-1.5 grid grid-cols-[1fr_1fr_3.5rem] gap-2 text-center text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              <span>Hour</span>
              <span>Min</span>
              <span>AM/PM</span>
            </div>

            <div className="grid grid-cols-[1fr_1fr_3.5rem] items-start gap-2">
              {/* Hours column */}
              <div
                ref={hourListRef}
                className="h-48 space-y-0.5 overflow-y-auto overscroll-contain rounded-xl bg-background/75 p-1 ring-1 ring-foreground/[0.06] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {HOURS_12.map((hr) => {
                  const active = parsed.hour12 === hr && Boolean(value);
                  return (
                    <button
                      key={hr}
                      type="button"
                      data-hr={hr}
                      onClick={() => updateTime(hr, parsed.minute, parsed.period)}
                      className={cn(
                        "flex h-9 w-full cursor-pointer items-center justify-center rounded-lg text-sm font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        active
                          ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                          : "text-foreground/80 hover:bg-card hover:text-foreground"
                      )}
                    >
                      {pad2(hr)}
                    </button>
                  );
                })}
              </div>

              {/* Minutes column (00–59) */}
              <div
                ref={minListRef}
                className="h-48 space-y-0.5 overflow-y-auto overscroll-contain rounded-xl bg-background/75 p-1 ring-1 ring-foreground/[0.06] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {ALL_MINUTES.map((min) => {
                  const active = parsed.minute === min && Boolean(value);
                  return (
                    <button
                      key={min}
                      type="button"
                      data-min={min}
                      onClick={() => updateTime(parsed.hour12, min, parsed.period)}
                      className={cn(
                        "flex h-9 w-full cursor-pointer items-center justify-center rounded-lg text-sm font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        active
                          ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                          : "text-foreground/80 hover:bg-card hover:text-foreground"
                      )}
                    >
                      {pad2(min)}
                    </button>
                  );
                })}
              </div>

              {/* AM / PM toggle */}
              <div className="flex flex-col gap-1 rounded-xl bg-background/75 p-1 ring-1 ring-foreground/[0.06]">
                {["AM", "PM"].map((period) => {
                  const active = parsed.period === period && Boolean(value);
                  return (
                    <button
                      key={period}
                      type="button"
                      onClick={() => updateTime(parsed.hour12, parsed.minute, period)}
                      className={cn(
                        "flex h-10 w-full cursor-pointer items-center justify-center rounded-lg text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        active
                          ? "bg-surface-dark text-surface-dark-foreground shadow-xs"
                          : "text-muted-foreground hover:bg-card hover:text-foreground"
                      )}
                    >
                      {period}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-border/80 px-3.5 py-2.5">
            <button
              type="button"
              onClick={setNow}
              className="cursor-pointer text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Now
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded-full bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary-hover"
            >
              Done
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
