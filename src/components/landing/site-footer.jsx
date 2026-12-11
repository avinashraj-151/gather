import { Logo } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center">
        <Logo className="text-foreground" />
        <p>© {new Date().getFullYear()} Gather. Event pages and registrations, no code needed.</p>
      </div>
    </footer>
  );
}
