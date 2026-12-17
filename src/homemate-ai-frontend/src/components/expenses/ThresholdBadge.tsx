import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";
import {
  CategorySpendingSummary,
  formatPercentageLabel,
  ThresholdState,
} from "../../utils/budgetMetrics";
import { formatVnd } from "../../utils/currency";

export function ThresholdBadge({
  state,
  label,
}: {
  state: ThresholdState;
  label: string;
}) {
  const containerClass =
    state === "reached"
      ? "bg-red-50 border-red-200"
      : state === "warning"
      ? "bg-amber-50 border-amber-300"
      : "bg-emerald-50 border-emerald-200";

  const textClass =
    state === "reached"
      ? "text-red-700"
      : state === "warning"
      ? "text-amber-800"
      : "text-emerald-800";

  const iconName: keyof typeof Ionicons.glyphMap =
    state === "reached"
      ? "alert-circle"
      : state === "warning"
      ? "warning"
      : "checkmark-circle";

  const iconColor =
    state === "reached"
      ? "#DC2626"
      : state === "warning"
      ? "#D97706"
      : "#059669";

  return (
    <View
      className={`flex-row items-center gap-1 px-2.5 py-1 rounded-lg border ${containerClass}`}
    >
      <Ionicons name={iconName} size={13} color={iconColor} />
      <Text className={`text-[11px] font-bold ${textClass}`}>{label}</Text>
    </View>
  );
}

export function CategoryThresholdCard({
  category,
}: {
  category: CategorySpendingSummary;
}) {
  const barWidthPct = Math.min(100, Math.max(0, category.percentage));
  const barColorClass =
    category.thresholdState === "reached"
      ? "bg-red-500"
      : category.thresholdState === "warning"
      ? "bg-amber-500"
      : "bg-brand-blue";

  return (
    <View className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3.5 gap-2">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-sm font-bold text-brand-navy flex-1">
          {category.name}
        </Text>
        <ThresholdBadge
          state={category.thresholdState}
          label={category.thresholdLabel}
        />
      </View>

      <View className="flex-row flex-wrap items-baseline justify-between gap-1">
        <Text className="text-xs font-semibold text-brand-navy">
          {formatVnd(category.actualSpent)}{" "}
          <Text className="font-normal text-brand-textMuted">
            / {formatVnd(category.plannedAmount)}
          </Text>
        </Text>
        <Text
          className={`text-xs font-bold ${
            category.thresholdState === "reached"
              ? "text-red-700"
              : category.thresholdState === "warning"
              ? "text-amber-700"
              : "text-brand-blue"
          }`}
        >
          {formatPercentageLabel(category.percentage)}
        </Text>
      </View>

      <View className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <View
          style={{ width: `${barWidthPct}%` }}
          className={`h-full rounded-full ${barColorClass}`}
        />
      </View>

      <Text
        className={`text-[11px] ${
          category.remaining < 0
            ? "font-semibold text-red-700"
            : "text-brand-textMuted"
        }`}
      >
        {category.remaining < 0
          ? `Overrun by ${formatVnd(Math.abs(category.remaining))}`
          : `Remaining: ${formatVnd(category.remaining)}`}
      </Text>
    </View>
  );
}
