import React from "react";
import { Text, View } from "react-native";
import { useAppStore } from "../../src/store/useAppStore";
import { formatVnd } from "../../src/utils/currency";

export default function DashboardScreen() {
  const { currentProject, currentProjectMembers, access } = useAppStore();

  const activeCrewCount = currentProjectMembers.filter(
    (m) => m.status === "active"
  ).length;
  const pendingCrewCount = currentProjectMembers.filter(
    (m) => m.status === "invited"
  ).length;

  return (
    <View className="gap-4">
      <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border">
        <Text className="text-xl font-bold text-brand-navy">
          Project Overview
        </Text>

        {access.canReadWriteFinancialsAndAI ? (
          <Text className="text-xs text-brand-textMuted mt-1">
            {currentProject?.name} {"·"} Planned Budget:{" "}
            {formatVnd(currentProject?.totalPlannedBudget ?? 0)}
          </Text>
        ) : (
          <Text className="text-xs text-brand-textMuted mt-1">
            {currentProject?.name} {"·"} Role: Crew Leader
          </Text>
        )}

        <Text className="text-xs text-brand-textSecondary mt-3">
          Active Crew Leaders: {activeCrewCount}
          {pendingCrewCount > 0 ? ` (${pendingCrewCount} pending invite)` : ""}
        </Text>
      </View>
    </View>
  );
}