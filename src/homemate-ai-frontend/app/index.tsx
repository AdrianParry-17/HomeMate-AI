import { Redirect } from "expo-router";
import React from "react";
import { useAppStore } from "../src/store/useAppStore";

export default function IndexGate() {
  const { currentUser } = useAppStore();
  if (!currentUser) {
    return <Redirect href="/(auth)/login" />;
  }
  return <Redirect href="/(app)/dashboard" />;
}