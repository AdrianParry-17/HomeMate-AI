import { Redirect, Slot, usePathname, useRouter } from "expo-router";
import React, { useEffect } from "react";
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
  const { currentUser, access } = useAppStore();
  const pathname = usePathname();
  const router = useRouter();

  // TC-ACC-01: Guard both declarative redirect and browser history/back navigation after sign out
  useEffect(() => {
    if (!currentUser) {
      router.replace("/(auth)/login");
    }
  }, [currentUser, router]);

  if (!currentUser) {
    return <Redirect href="/(auth)/login" />;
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