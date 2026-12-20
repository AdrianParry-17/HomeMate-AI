import { Redirect, Slot, usePathname } from "expo-router";
import React from "react";
import { AppShell } from "../../src/components/layout/AppShell";
import { useAppStore } from "../../src/store/useAppStore";
import { WorkspaceTab } from "../../src/types/domain";

const KNOWN_TABS: WorkspaceTab[] = [
  "dashboard",
  "expenses",
  "schedule",
  "attendance",
  "assistant",
];

export default function ProtectedAppLayout() {
  const { currentUser, access, passwordSetupReason } = useAppStore();
  const pathname = usePathname();

  // TC-ACC-01: signed-out users go to the login screen, both when a protected
  // URL is opened directly and after sign out or browser back (the layout
  // re-renders when currentUser becomes null). Only <Redirect> is used: an
  // imperative router.replace in an effect runs before the root navigator is
  // mounted when a protected URL is the first page loaded, and the page stays
  // blank ("Attempted to navigate before mounting the Root Layout").
  if (!currentUser) {
    return <Redirect href="/(auth)/login" />;
  }

  // FR-02: a reset or invitation link signed the user in; a password comes first.
  if (passwordSetupReason) {
    return <Redirect href="/set-password" />;
  }

  // BR-03: Block direct URL access to unauthorized tabs for Crew Leaders
  const routeSegment = pathname
    .split("/")
    .filter(Boolean)
    .pop() as WorkspaceTab | undefined;

  if (
    routeSegment &&
    KNOWN_TABS.includes(routeSegment) &&
    !access.allowedTabs.includes(routeSegment)
  ) {
    return <Redirect href="/(app)/dashboard" />;
  }

  return (
    <AppShell>
      <Slot />
    </AppShell>
  );
}