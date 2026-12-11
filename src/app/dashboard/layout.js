import { DashboardShell } from "@/components/dashboard/sidebar";
import { requireOrg } from "@/lib/auth";

export const metadata = { title: "Dashboard · Gather" };

// Two parts: the collapsible sidebar (navigation + account) and the main content area.
export default async function DashboardLayout({ children }) {
  const { org } = await requireOrg();

  return (
    <DashboardShell
      org={{ name: org.name, email: org.email, logo_url: org.logo_url }}
      isActive={org.is_active}
    >
      {children}
    </DashboardShell>
  );
}
