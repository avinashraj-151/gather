"use client";

import { AccountMenu } from "@/components/account/account-menu";

// Home page header, logged in: the shared account menu as a round avatar.
export function AccountActions({ account }) {
  return <AccountMenu account={account} variant="avatar" />;
}
