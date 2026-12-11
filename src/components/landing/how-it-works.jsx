import Image from "next/image";

const STEPS = [
  {
    title: "Create the event",
    body: "Name, date, time, venue or online link, banner and logo.",
    image: "/steps/create-event.jpg",
    alt: "A desk calendar with one day marked, a plus button and a location pin",
  },
  {
    title: "Design the page",
    body: "Pick a template, add sections like schedule, speakers and FAQs, then set colors and fonts.",
    image: "/steps/design-page.jpg",
    alt: "A page layout with color swatches and a cursor",
  },
  {
    title: "Set the form and tickets",
    body: "Choose the fields to collect, and add ticket types with seat limits and dates.",
    image: "/steps/form-tickets.jpg",
    alt: "A clipboard form with checkboxes next to an event ticket",
  },
  {
    title: "Publish and share",
    body: "Get a link like gather.app/event/techfest-2027. Registrations close when seats run out.",
    image: "/steps/publish-share.jpg",
    alt: "Two linked chain rings with a check mark and a paper plane",
  },
];

// The step images have a soft off-white background; the card uses the same
// color so the picture blends into the card instead of looking pasted on.
const CARD_COLOR = "#f4efea";

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-card">
      <div className="mx-auto max-w-6xl px-5 py-24">
        <p className="text-sm font-medium text-primary">How it works</p>
        <h2 className="mt-2 text-balance font-display text-4xl leading-tight sm:text-5xl">
          From idea to registrations in four steps
        </h2>

        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="group overflow-hidden rounded-2xl border transition-transform duration-300 hover:-translate-y-1"
              style={{ backgroundColor: CARD_COLOR }}
            >
              <div className="relative aspect-[3/2] overflow-hidden">
                <Image
                  src={step.image}
                  alt={step.alt}
                  fill
                  sizes="(min-width: 1024px) 270px, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>

              {/* ticket perforation: dashed line with a notch on each side */}
              <div className="relative">
                <span className="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-card" />
                <span className="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-card" />
                <div className="mx-6 border-t-2 border-dashed border-foreground/15" />
              </div>

              <div className="p-6 pt-5">
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-3xl leading-none text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="font-medium">{step.title}</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
