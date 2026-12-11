"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  AlignLeft,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  CircleDot,
  Copy,
  GripVertical,
  Hash,
  Mail,
  Paperclip,
  Phone,
  ShieldCheck,
  Plus,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FIELD_TYPES,
  FILE_KINDS,
  FILE_MAX_MB,
  cleanRules,
  defaultRules,
  describeRules,
  fieldHasOptions,
  fieldUsesPlaceholder,
  ruleKind,
  rulesProblem,
} from "@/lib/form-builder";

export const TYPE_ICONS = {
  short_text: Type,
  long_text: AlignLeft,
  email: Mail,
  phone: Phone,
  number: Hash,
  dropdown: ChevronDown,
  radio: CircleDot,
  checkbox: CheckSquare,
  date: CalendarDays,
  file: Paperclip,
};

// Short helper line under the type picker, so organizers know what each type does.
const TYPE_HINTS = {
  short_text: "One line of text, like a name or college.",
  long_text: "A few sentences, like a question or address.",
  email: "Checks that the answer is a valid email.",
  phone: "Checks that the answer is a valid phone number.",
  number: "Digits only, like age or team size.",
  dropdown: "Pick one option from a compact list.",
  radio: "Pick one option, all shown at once.",
  checkbox: "Tick as many options as apply.",
  date: "A calendar date picker.",
  file: "Attendees upload a file, like a resume or ID card.",
};

function getTypeLabel(type) {
  return FIELD_TYPES.find((t) => t.type === type)?.label ?? type;
}

// Editable list of choices with drag-to-reorder, Enter-to-add and paste-a-list.
function OptionsEditor({ options, onChange }) {
  const listRef = useRef(null);
  const [dragIdx, setDragIdx] = useState(null);

  const normalized = options.map((o) => o.trim().toLowerCase());
  const duplicates = new Set(normalized.filter((o, i) => o && normalized.indexOf(o) !== i));
  const emptyCount = normalized.filter((o) => !o).length;

  const focusOption = (idx) =>
    requestAnimationFrame(() => listRef.current?.querySelectorAll("input")[idx]?.focus());

  const setOption = (idx, value) => onChange(options.map((o, i) => (i === idx ? value : o)));

  const insertAfter = (idx, values) => {
    const next = [...options];
    next.splice(idx + 1, 0, ...values);
    onChange(next);
    focusOption(idx + values.length);
  };

  const remove = (idx) => {
    onChange(options.filter((_, i) => i !== idx));
    focusOption(Math.max(0, idx - 1));
  };

  const move = (from, to) => {
    if (from === to) return;
    const next = [...options];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <Label className="text-xs font-medium">Options</Label>
        <span className="text-[11px] text-muted-foreground tabular-nums">{options.length} choices</span>
      </div>

      <div ref={listRef} className="space-y-1.5">
        {options.map((opt, idx) => {
          const isDuplicate = duplicates.has(opt.trim().toLowerCase());
          return (
            <div
              key={idx}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                setDragIdx(idx);
              }}
              onDragOver={(e) => {
                if (dragIdx === null) return;
                e.preventDefault();
                if (dragIdx !== idx) {
                  move(dragIdx, idx);
                  setDragIdx(idx);
                }
              }}
              onDragEnd={() => setDragIdx(null)}
              className={`group/opt flex items-center gap-1.5 rounded-lg transition-opacity ${
                dragIdx === idx ? "opacity-40" : ""
              }`}
            >
              <GripVertical
                aria-hidden="true"
                className="size-4 shrink-0 cursor-grab text-muted-foreground/40 transition-colors group-hover/opt:text-muted-foreground"
              />
              <Input
                value={opt}
                maxLength={120}
                aria-invalid={isDuplicate || undefined}
                aria-label={`Option ${idx + 1}`}
                onChange={(e) => setOption(idx, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    insertAfter(idx, [""]);
                  } else if (e.key === "Backspace" && opt === "" && options.length > 1) {
                    e.preventDefault();
                    remove(idx);
                  }
                }}
                onPaste={(e) => {
                  // Pasting several lines ("CSE\nECE\nME") turns each line into its own option.
                  const lines = e.clipboardData
                    .getData("text")
                    .split(/\r?\n/)
                    .map((l) => l.trim())
                    .filter(Boolean);
                  if (lines.length < 2) return;
                  e.preventDefault();
                  const next = [...options];
                  next.splice(idx, opt === "" ? 1 : 0, ...lines);
                  onChange(next.slice(0, 30));
                }}
                placeholder={`Option ${idx + 1}`}
                className="h-9 text-sm"
              />
              <button
                type="button"
                aria-label={`Remove option ${idx + 1}`}
                disabled={options.length <= 1}
                onClick={() => remove(idx)}
                className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-30"
              >
                <X className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {(duplicates.size > 0 || emptyCount > 0) && (
        <p className="flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-2 text-[11px] leading-snug text-amber-800">
          <AlertTriangle className="mt-px size-3.5 shrink-0" />
          {duplicates.size > 0
            ? "Two options have the same text. Attendees won't be able to tell them apart."
            : "Empty options are skipped when the form is saved."}
        </p>
      )}

      <div className="flex items-center justify-between pt-0.5">
        <button
          type="button"
          disabled={options.length >= 30}
          onClick={() => insertAfter(options.length - 1, [""])}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary-hover disabled:opacity-40"
        >
          <Plus className="size-3.5" /> Add option
        </button>
        <span className="text-[10px] text-muted-foreground">Tip: paste a list to add many</span>
      </div>
    </div>
  );
}

// "12" -> 12, "" -> undefined (so the rule is removed)
const toNumber = (value) => (value === "" || value === null ? undefined : Number(value));

function RuleNumber({ id, label, value, onChange, min, max, step, placeholder }) {
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <Label htmlFor={id} className="text-[11px] font-normal text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(toNumber(e.target.value))}
        className="h-9 text-sm tabular-nums"
      />
    </div>
  );
}

// Validation rules for the selected field: length for text, range for numbers,
// allowed types and size for file uploads.
function RulesEditor({ field, onChange }) {
  const kind = ruleKind(field.type);
  if (!kind) return null;
  const rules = field.rules ?? {};
  const setRule = (key, value) => {
    const next = { ...rules, [key]: value };
    if (value === undefined) delete next[key];
    onChange({ ...field, rules: next });
  };
  const problem = rulesProblem(field);
  const summary = describeRules(field);

  return (
    <div className="space-y-3 rounded-xl border border-foreground/[0.06] bg-background/60 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <ShieldCheck className="size-3.5 text-primary" /> Validation
        </p>
        {summary && !problem && (
          <span className="truncate rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">{summary}</span>
        )}
      </div>

      {kind === "length" && (
        <div className="flex gap-2">
          <RuleNumber id="rule-minlen" label="Min characters" min={0} max={5000} step={1} placeholder="None"
            value={rules.minLength} onChange={(v) => setRule("minLength", v === undefined ? v : Math.max(0, Math.round(v)))} />
          <RuleNumber id="rule-maxlen" label="Max characters" min={1} max={5000} step={1} placeholder="None"
            value={rules.maxLength} onChange={(v) => setRule("maxLength", v === undefined ? v : Math.max(1, Math.round(v)))} />
        </div>
      )}

      {kind === "range" && (
        <div className="flex gap-2">
          <RuleNumber id="rule-min" label="Minimum value" placeholder="None" value={rules.min} onChange={(v) => setRule("min", v)} />
          <RuleNumber id="rule-max" label="Maximum value" placeholder="None" value={rules.max} onChange={(v) => setRule("max", v)} />
        </div>
      )}

      {kind === "file" && (
        <>
          <div className="space-y-1.5">
            <p className="text-[11px] text-muted-foreground">Allowed file types</p>
            <div className="flex flex-wrap gap-1.5">
              {FILE_KINDS.map((k) => {
                const on = (rules.fileTypes ?? []).includes(k.id);
                return (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={on}
                    title={k.hint}
                    onClick={() =>
                      setRule("fileTypes", on ? rules.fileTypes.filter((t) => t !== k.id) : [...(rules.fileTypes ?? []), k.id])
                    }
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      on
                        ? "border-primary/40 bg-primary/10 text-primary"
                        : "border-foreground/10 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="rule-size" className="text-[11px] font-normal text-muted-foreground">
                Max file size
              </Label>
              <span className="text-xs font-semibold tabular-nums">{rules.maxSizeMb ?? FILE_MAX_MB} MB</span>
            </div>
            <input
              id="rule-size"
              type="range"
              min={1}
              max={FILE_MAX_MB}
              step={1}
              value={rules.maxSizeMb ?? FILE_MAX_MB}
              onChange={(e) => setRule("maxSizeMb", Number(e.target.value))}
              className="w-full cursor-pointer accent-primary"
            />
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            Files are private. Only your team can open them from the participants list.
          </p>
        </>
      )}

      {problem ? (
        <p className="flex items-start gap-1.5 text-[11px] text-destructive">
          <AlertTriangle className="mt-px size-3.5 shrink-0" /> {problem}
        </p>
      ) : (
        kind !== "file" && (
          <p className="text-[11px] text-muted-foreground">Leave empty for no limit. Checked in the browser and again on our server.</p>
        )
      )}
    </div>
  );
}

export function FieldInspector({ field, onChange, onDelete, onDuplicate, saveStatus, duplicateLabel }) {
  if (!field) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Type className="size-5" />
        </span>
        <p className="mt-3 text-sm font-medium text-foreground">No field selected</p>
        <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-muted-foreground">
          Click any question in the form preview, or add a new one from the left panel.
        </p>
      </div>
    );
  }

  const showOptions = fieldHasOptions(field.type);
  const showPlaceholder = fieldUsesPlaceholder(field.type);
  const TypeIcon = TYPE_ICONS[field.type] ?? Type;

  const handleTypeChange = (nextType) => {
    if (nextType === field.type) return;
    const nextMeta = FIELD_TYPES.find((t) => t.type === nextType);
    onChange({
      ...field,
      type: nextType,
      options: fieldHasOptions(nextType)
        ? field.options?.length
          ? field.options
          : ["Option 1", "Option 2", "Option 3"]
        : [],
      placeholder: fieldUsesPlaceholder(nextType) ? nextMeta?.placeholder || "" : "",
      // Keep rules that still apply (text → long text keeps lengths), drop the rest.
      rules: ruleKind(nextType) === ruleKind(field.type) ? cleanRules(nextType, field.rules) : defaultRules(nextType),
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b px-5 py-4">
        <h2 className="font-heading text-base font-bold tracking-tight text-foreground">
          Field settings
        </h2>
        <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-primary uppercase">
          <TypeIcon className="size-3" />
          {getTypeLabel(field.type)}
        </span>
      </div>

      {/* Scrollable controls */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="fb-label" className="text-xs font-medium">
              Question
            </Label>
            <span className="text-[10px] text-muted-foreground tabular-nums">{field.label.length}/100</span>
          </div>
          <Input
            id="fb-label"
            value={field.label}
            maxLength={100}
            aria-invalid={!field.label.trim() || duplicateLabel || undefined}
            onChange={(e) => onChange({ ...field, label: e.target.value })}
            placeholder="e.g. Year of study"
          />
          {!field.label.trim() ? (
            <p className="text-[11px] text-destructive">Every question needs a label.</p>
          ) : (
            duplicateLabel && (
              <p className="text-[11px] text-amber-700">
                Another question has the same label. Your CSV export will have two identical columns.
              </p>
            )
          )}
        </div>

        {/* Visual type picker */}
        <div className="space-y-2">
          <Label className="text-xs font-medium">Answer type</Label>
          <div role="radiogroup" aria-label="Answer type" className="grid grid-cols-3 gap-1.5">
            {FIELD_TYPES.map((t) => {
              const Icon = TYPE_ICONS[t.type] ?? Type;
              const active = t.type === field.type;
              return (
                <button
                  key={t.type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleTypeChange(t.type)}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] font-medium transition-all ${
                    active
                      ? "border-primary bg-primary/[0.06] text-primary shadow-[0_0_0_3px_rgba(216,59,24,0.08)]"
                      : "border-foreground/[0.08] text-muted-foreground hover:border-foreground/20 hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" />
                  <span className="leading-tight">{t.label.replace(" buttons", "")}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground">{TYPE_HINTS[field.type]}</p>
        </div>

        {/* Required toggle switch */}
        <div className="flex items-start justify-between gap-3 rounded-xl border border-foreground/[0.06] bg-background/60 p-3">
          <div>
            <p className="text-xs font-semibold text-foreground">Required</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {field.required ? "Attendees can't register without answering." : "Attendees can skip this question."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={field.required}
            aria-label="Required"
            onClick={() => onChange({ ...field, required: !field.required })}
            className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
              field.required ? "bg-primary" : "bg-foreground/15"
            }`}
          >
            <span
              className={`block size-5 rounded-full bg-white shadow-xs transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                field.required ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <RulesEditor field={field} onChange={onChange} />

        {showOptions && (
          <OptionsEditor options={field.options ?? []} onChange={(options) => onChange({ ...field, options })} />
        )}

        {showPlaceholder && (
          <div className="space-y-1.5">
            <Label htmlFor="fb-placeholder" className="text-xs font-medium">
              Placeholder <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="fb-placeholder"
              value={field.placeholder ?? ""}
              maxLength={150}
              onChange={(e) => onChange({ ...field, placeholder: e.target.value })}
              placeholder="Hint text shown inside the box"
            />
          </div>
        )}
      </div>

      {/* Field actions (saving is automatic) */}
      <div className="space-y-2.5 border-t bg-card px-5 py-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onDuplicate}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-foreground/10 py-2 text-xs font-medium text-foreground transition-colors hover:bg-muted"
          >
            <Copy className="size-3.5" /> Duplicate
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-foreground/10 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="size-3.5" /> Delete
          </button>
        </div>
        <p className="text-center text-[11px] text-muted-foreground">{saveStatus}</p>
      </div>
    </div>
  );
}
