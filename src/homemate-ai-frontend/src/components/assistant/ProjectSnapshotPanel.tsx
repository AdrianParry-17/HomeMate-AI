import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { AiResponseMode, SanitizedProjectContext } from "../../types/domain";
import { formatVnd } from "../../utils/currency";

interface Props {
  snapshot: SanitizedProjectContext;
  mockMode: AiResponseMode;
  onChangeMockMode: (mode: AiResponseMode) => void;
  disabled?: boolean;
}

const MOCK_MODE_OPTIONS: Array<{ key: AiResponseMode; label: string }> = [
  { key: "live", label: "Live AI" },
  { key: "normal", label: "Mock: Normal" },
  { key: "slow_19s", label: "Delay 19s" },
  { key: "timeout_21s", label: "Timeout >20s" },
  { key: "service_error", label: "Service Error" },
];

export function ProjectSnapshotPanel({
  snapshot,
  mockMode,
  onChangeMockMode,
  disabled,
}: Props) {
  const totalStages = snapshot.stages.length;
  const completedStages = snapshot.stages.filter(
    (s) => s.status === "completed"
  ).length;
  const inProgressStage = snapshot.stages.find(
    (s) => s.status === "in_progress"
  );
  const progressPct =
    totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0;

  return (
    <View className="bg-white rounded-2xl border border-brand-border p-4 gap-3.5">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-xs font-bold uppercase tracking-wider text-brand-navy">
          Project Snapshot
        </Text>
        <View className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 flex-row items-center gap-1">
          <Ionicons name="shield-checkmark-outline" size={11} color="#047857" />
          <Text className="text-[10px] font-bold text-emerald-800">
            PII-Free Context
          </Text>
        </View>
      </View>

      <View className="bg-slate-50 rounded-xl p-3 border border-slate-200/70 gap-2">
        <View>
          <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
            ACTIVE PROJECT
          </Text>
          <Text className="text-xs font-bold text-brand-navy mt-0.5">
            {snapshot.projectName}
          </Text>
        </View>

        <View className="flex-row justify-between items-center pt-1.5 border-t border-slate-200/60">
          <Text className="text-[11px] text-brand-textMuted">
            Planned Budget
          </Text>
          <Text className="text-xs font-bold text-brand-navy">
            {formatVnd(snapshot.totalPlannedBudget)}
          </Text>
        </View>

        <View className="flex-row justify-between items-center">
          <Text className="text-[11px] text-brand-textMuted">
            Schedule Progress
          </Text>
          <Text className="text-xs font-bold text-brand-blue">
            {completedStages}/{totalStages} stages ({progressPct}%)
          </Text>
        </View>

        <View>
          <Text className="text-[11px] text-brand-textMuted">
            Current Stage
          </Text>
          <Text className="text-xs font-semibold text-brand-navy mt-0.5">
            {inProgressStage
              ? `#${inProgressStage.sequenceOrder} ${inProgressStage.name}`
              : totalStages === 0
              ? "No stages added yet"
              : "No stage currently In Progress"}
          </Text>
        </View>
      </View>

      <Text className="text-[11px] text-brand-textMuted leading-relaxed">
        Context sent to AI is strictly scoped to this project and excludes
        worker names and phone numbers.
      </Text>

      {/* Mock AI Simulation Selector (for verifying Loading / 19s / 20s Timeout / Fallback) */}
      <View className="pt-2.5 border-t border-slate-100 gap-2">
        <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
          AI Response Mode (Live or test mocks)
        </Text>
        <View className="flex-row flex-wrap gap-1.5">
          {MOCK_MODE_OPTIONS.map((opt) => {
            const active = mockMode === opt.key;
            return (
              <Pressable
                key={opt.key}
                disabled={disabled}
                onPress={() => onChangeMockMode(opt.key)}
                className={`px-2.5 py-1.5 rounded-lg border ${
                  active
                    ? "bg-brand-blueLight border-brand-blue"
                    : "bg-white border-brand-border"
                } ${disabled ? "opacity-50" : ""}`}
              >
                <Text
                  className={`text-[10px] font-bold ${
                    active ? "text-brand-blue" : "text-brand-textSecondary"
                  }`}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}