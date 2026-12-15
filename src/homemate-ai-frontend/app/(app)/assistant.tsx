import React from "react";
import { Text, View } from "react-native";
import { useAppStore } from "../../src/store/useAppStore";

export default function AssistantScreen() {
  const { currentProject } = useAppStore();

  return (
    <View className="bg-white p-6 rounded-2xl border border-brand-border">
      <Text className="text-xl font-bold text-brand-navy">
        AI Construction Assistant
      </Text>
      <Text className="text-xs text-brand-textMuted mt-1">
        Synced Project: {currentProject?.name}
      </Text>
    </View>
  );
}