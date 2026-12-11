import { SettingsStudio } from "@/components/settings/settings-studio";
import { requireOrg } from "@/lib/auth";

export const metadata = { title: "Settings · Gather" };

function formatMemberSince(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export default async function SettingsPage() {
  const { user, org } = await requireOrg();

  return (
    <SettingsStudio
      initialOrg={{
        id: org.id,
        name: org.name ?? "",
        email: org.email ?? "",
        phone: org.phone ?? "",
        description: org.description ?? "",
        logo_url: org.logo_url ?? null,
        is_active: org.is_active ?? true,
      }}
      loginEmail={user.email ?? org.email ?? ""}
      memberSince={formatMemberSince(org.created_at)}
    />
  );
}
