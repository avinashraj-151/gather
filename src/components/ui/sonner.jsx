"use client"

import { Toaster as Sonner } from "sonner"
import { CircleCheck, CircleX, Info, Loader2, TriangleAlert } from "lucide-react"

// shadcn-style wrapper around Sonner, using the app's theme colors.
// Show a toast from any client component: toast.error("..."), toast.success("...")
function Toaster(props) {
  return (
    <Sonner
      position="top-center"
      icons={{
        success: <CircleCheck className="size-4 text-emerald-600" />,
        error: <CircleX className="size-4 text-destructive" />,
        warning: <TriangleAlert className="size-4 text-amber-600" />,
        info: <Info className="size-4" />,
        loading: <Loader2 className="size-4 animate-spin" />,
      }}
      style={{
        "--normal-bg": "var(--card)",
        "--normal-text": "var(--card-foreground)",
        "--normal-border": "var(--border)",
        "--border-radius": "var(--radius)",
      }}
      toastOptions={{ classNames: { toast: "font-sans shadow-lg", description: "!text-muted-foreground" } }}
      {...props}
    />
  )
}

export { Toaster }
