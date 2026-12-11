import { CalendarDays, LayoutDashboard, Settings, Users } from "lucide-react";

// Sidebar links. `exact` = only active on that exact path (Overview would
// otherwise match every /dashboard/* page).
export const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/events", label: "Events", icon: CalendarDays },
  { href: "/dashboard/participants", label: "Participants", icon: Users },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];
