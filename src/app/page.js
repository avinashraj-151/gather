import { Hero } from "@/components/landing/hero";
import { StickyHeader } from "@/components/landing/sticky-header";
import { AttendeeView } from "@/components/landing/attendee-view";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Features } from "@/components/landing/features";
import { Testimonials } from "@/components/landing/testimonials";
import { Faq, FinalCta } from "@/components/landing/faq-and-cta";
import { SiteFooter } from "@/components/landing/site-footer";
import { getSession } from "@/lib/auth";

// Public marketing home page. StickyHeader morphs from a wide hero header into a floating pill on scroll.
// Logged-in organizations see their avatar + "Dashboard" in the header instead of Log in / Get started.
export default async function Home() {
  const { user, org } = await getSession();
  // If the org row can't be read, still treat them as logged in (fall back to the email).
  const account = user
    ? { name: org?.name ?? user.email, email: user.email, logo_url: org?.logo_url ?? null }
    : null;

  return (
    <>
      <StickyHeader account={account} />
      <main className="flex-1">
        <Hero />
        <AttendeeView />
        <HowItWorks />
        <Features />
        <Testimonials />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </>
  );
}
