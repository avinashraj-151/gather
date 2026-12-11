import Image from "next/image";
import { CalendarDays, Check, MapPin } from "lucide-react";

// A static, made-up example event drawn as a ticket. It shows visitors
// what a published Gather event page looks like.
const TICKETS = [
  { name: "General", left: 142, total: 300 },
  { name: "Student pass", left: 37, total: 150 },
  { name: "VIP", left: 4, total: 20 },
];

function SeatBar({ left, total }) {
  const taken = Math.round(((total - left) / total) * 100);
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary" style={{ width: `${taken}%` }} />
    </div>
  );
}

export function EventPreview() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      {/* main ticket */}
      <div className="drop-shadow-[0_24px_40px_rgba(34,28,27,0.14)]">
        <div className="ticket overflow-hidden rounded-3xl bg-card" style={{ "--notch-y": "47%" }}>
          {/* banner */}
          <div className="relative h-56 overflow-hidden bg-surface-dark text-surface-dark-foreground">
            <Image
              src="/attendee.jpg"
              alt="A smiling attendee collects her badge at the registration desk"
              fill
              sizes="(min-width: 1024px) 28rem, 90vw"
              className="object-cover object-[50%_18%]"
            />
            {/* warm espresso fade so the title stays readable on any photo */}
            <div className="absolute inset-0 bg-gradient-to-t from-surface-dark/90 via-surface-dark/25 to-transparent" />
            <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-card/85 px-2.5 py-1 text-xs font-medium text-foreground backdrop-blur">
              <span className="size-1.5 rounded-full bg-primary" />
              Tech · Offline
            </span>
            <p className="absolute inset-x-5 bottom-4 font-display text-4xl leading-none drop-shadow-sm">
              TechFest 2027
            </p>
          </div>

          <div className="space-y-2 px-5 pt-4 pb-5 text-sm text-muted-foreground">
            <p className="flex items-center gap-2">
              <CalendarDays className="size-4" /> Sat, 6 Feb 2027 · 10:00 AM – 6:00 PM
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="size-4" /> Main Auditorium, Pune
            </p>
          </div>

          {/* perforation */}
          <div className="mx-5 border-t-2 border-dashed border-border" />

          <div className="space-y-3 p-5">
            {TICKETS.map((ticket) => (
              <div key={ticket.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">{ticket.name}</span>
                  <span className={ticket.left < 10 ? "font-medium text-primary" : "text-muted-foreground"}>
                    {ticket.left} seats left
                  </span>
                </div>
                <SeatBar left={ticket.left} total={ticket.total} />
              </div>
            ))}
            <div className="pt-2">
              <div className="flex h-10 items-center justify-center rounded-full bg-primary text-sm font-medium text-primary-foreground">
                Register for free
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* floating: new registration */}
      <div
        className="float absolute -right-8 top-20 hidden w-56 rounded-2xl border bg-card p-3 shadow-lg sm:block"
        style={{ "--tilt": "3deg", animationDelay: "0.4s" }}
      >
        <div className="flex items-center gap-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Check className="size-4" />
          </span>
          <div className="text-xs leading-tight">
            <p className="font-medium text-foreground">New registration</p>
            <p className="text-muted-foreground">Priya S. · Student pass</p>
          </div>
        </div>
      </div>

      {/* floating: registrations counter */}
      <div
        className="float absolute -left-6 -bottom-6 hidden rounded-2xl bg-surface-dark px-4 py-3 text-surface-dark-foreground shadow-lg sm:block"
        style={{ "--tilt": "-4deg" }}
      >
        <p className="text-xs opacity-70">Registrations</p>
        <p className="font-display text-3xl leading-tight">
          287 <span className="text-base opacity-60">/ 470</span>
        </p>
      </div>
    </div>
  );
}
