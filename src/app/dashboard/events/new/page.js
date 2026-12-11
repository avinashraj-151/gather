import { EventWizard } from "@/components/events/event-wizard";
import { requireOrg } from "@/lib/auth";

export const metadata = { title: "New event · Gather" };

export default async function NewEventPage() {
  const { org } = await requireOrg();

  return (
    <EventWizard
      defaults={{
        organizer_name: org.name ?? "",
        contact_email: org.email ?? "",
        contact_phone: org.phone ?? "",
      }}
    />
  );
}
