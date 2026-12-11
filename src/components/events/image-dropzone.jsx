"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ImageUp, ImagePlus, Upload, X } from "lucide-react";
import { LOGO_TYPES } from "@/lib/validations/auth";

// Shared behaviour for both pickers: a hidden file input plus drag-and-drop.
// `value` is { file, url } (url = local preview) or null. Validation happens in the parent.
function useImagePicker(onSelect) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(files) {
    const file = files?.[0];
    if (file) onSelect(file);
    if (inputRef.current) inputRef.current.value = ""; // allow picking the same file again
  }

  const dropProps = {
    onDragOver: (event) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (event) => {
      event.preventDefault();
      setDragging(false);
      handleFiles(event.dataTransfer.files);
    },
  };

  return { inputRef, dragging, dropProps, browse: () => inputRef.current?.click(), handleFiles };
}

function HiddenInput({ id, inputRef, invalid, onFiles }) {
  return (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={LOGO_TYPES.join(",")}
      className="sr-only"
      aria-invalid={invalid || undefined}
      onChange={(event) => onFiles(event.target.files)}
    />
  );
}

function keyboardClick(browse) {
  return (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      browse();
    }
  };
}

// Wide 16:9 banner picker. Once an image is chosen it fills the box,
// with a "Replace" button on top and a small remove button.
export function BannerUpload({ id, value, onSelect, onRemove, invalid }) {
  const { inputRef, dragging, dropProps, browse, handleFiles } = useImagePicker(onSelect);

  return (
    <>
      <HiddenInput id={id} inputRef={inputRef} invalid={invalid} onFiles={handleFiles} />
      {value ? (
        <div className="relative aspect-video overflow-hidden rounded-2xl border bg-muted" {...dropProps}>
          <Image src={value.url} alt="Banner preview" fill unoptimized className="object-cover" />
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove banner"
            className="absolute top-3 right-3 flex size-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/75"
          >
            <X className="size-4" />
          </button>
          <button
            type="button"
            onClick={browse}
            className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-foreground shadow-md transition-colors hover:bg-white/90"
          >
            <ImagePlus className="size-4" /> Replace
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload banner: drop an image here or press Enter to browse"
          onClick={browse}
          onKeyDown={keyboardClick(browse)}
          {...dropProps}
          className={`flex aspect-video w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-4 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-foreground/10 ${
            dragging
              ? "border-primary bg-primary/5"
              : invalid
                ? "border-destructive/60 bg-destructive/5"
                : "border-input bg-card hover:border-primary/60 hover:bg-primary/[0.03]"
          }`}
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ImageUp className="size-5" />
          </span>
          <p className="text-sm font-medium">
            {dragging ? "Drop it here" : <>Drag a banner here, or <span className="text-primary">browse</span></>}
          </p>
        </div>
      )}
    </>
  );
}

// Small square logo picker with a short hint beside it.
export function LogoUpload({ id, value, onSelect, onRemove, invalid, hint }) {
  const { inputRef, dragging, dropProps, browse, handleFiles } = useImagePicker(onSelect);

  return (
    <div className="flex items-center gap-4">
      <HiddenInput id={id} inputRef={inputRef} invalid={invalid} onFiles={handleFiles} />
      {value ? (
        <div className="relative size-24 shrink-0 overflow-hidden rounded-2xl border bg-muted" {...dropProps}>
          <Image src={value.url} alt="Logo preview" fill unoptimized className="object-cover" />
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove logo"
            className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-colors hover:bg-black/75"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload logo: drop an image here or press Enter to browse"
          onClick={browse}
          onKeyDown={keyboardClick(browse)}
          {...dropProps}
          className={`flex size-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-foreground/10 ${
            dragging
              ? "border-primary bg-primary/5"
              : invalid
                ? "border-destructive/60 bg-destructive/5"
                : "border-input bg-card hover:border-primary/60 hover:bg-primary/[0.03]"
          }`}
        >
          <Upload className="size-5 text-muted-foreground" />
          <span className="text-xs font-medium">Upload logo</span>
        </div>
      )}
      <div className="min-w-0 text-sm text-muted-foreground">
        <p>{hint}</p>
        {value && (
          <button type="button" onClick={browse} className="mt-1 font-medium text-primary hover:underline">
            Replace logo
          </button>
        )}
      </div>
    </div>
  );
}
