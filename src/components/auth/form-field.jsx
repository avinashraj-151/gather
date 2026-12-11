import { Label } from "@/components/ui/label";

// Label + control. Error messages are shown as toasts, not under the field;
// a field with an error just gets aria-invalid (red border).
export function FormField({ id, label, hint, error, optional = false, required = false, children }) {
  const hintId = `${id}-hint`;

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
        {required && <span className="text-primary">*</span>}
      </Label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": hint ? hintId : undefined,
      })}
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
