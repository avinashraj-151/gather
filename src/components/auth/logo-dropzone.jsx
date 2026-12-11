"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImageUp, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LOGO_TYPES } from "@/lib/validations/auth";

function formatSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Full-width logo picker: drag a file in, or click / press Enter to browse.
// `value` is { file, url } (url = local preview) or null. Validation happens in the parent.
export function LogoDropzone({ id, value, onSelect, onRemove, invalid, describedBy }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const browse = () => inputRef.current?.click();

  function handleFiles(files) {
    const file = files?.[0];
    if (file) onSelect(file);
    if (inputRef.current) inputRef.current.value = ""; // allow re-picking the same file
  }

  const input = (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={LOGO_TYPES.join(",")}
      className="sr-only"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={(event) => handleFiles(event.target.files)}
    />
  );

  // A logo is picked: show a preview card with Replace / Remove.
  if (value) {
    return (
      <>
      {input}
      <div className="flex items-center gap-4 rounded-2xl border bg-card p-3 pr-4">
        <div className="relative size-16 shrink-0 overflow-hidden rounded-xl border bg-muted">
          <Image src={value.url} alt="Logo preview" fill unoptimized className="object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{value.file.name}</p>
          <p className="text-xs text-muted-foreground">{formatSize(value.file.size)}</p>
        </div>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="icon" aria-label="Replace logo" onClick={browse}>
            <RefreshCw />
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label="Remove logo" onClick={onRemove}>
            <Trash2 />
          </Button>
        </div>
      </div>
      </>
    );
  }

  // Nothing picked yet: the big drop area. The <input> sits outside the clickable
  // div so its own click event can't bubble up and open the file picker twice.
  return (
    <>
    {input}
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload logo: drop an image here or press Enter to browse"
      onClick={browse}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          browse();
        }
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        handleFiles(event.dataTransfer.files);
      }}
      className={`flex w-full cursor-pointer items-center gap-3.5 rounded-xl border border-dashed px-4 py-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-foreground/10 ${
        dragging
          ? "border-primary bg-primary/5"
          : invalid
            ? "border-destructive/60 bg-destructive/5"
            : "border-input bg-card hover:border-primary/60 hover:bg-primary/[0.03]"
      }`}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ImageUp className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium">
          {dragging ? "Drop it here" : <>Drag your logo here, or <span className="text-primary underline-offset-4 hover:underline">browse</span></>}
        </p>
        <p className="text-xs text-muted-foreground">PNG, JPG or WebP, up to 2 MB. Square works best.</p>
      </div>
    </div>
    </>
  );
}
