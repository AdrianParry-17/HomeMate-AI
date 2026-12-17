import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import {
  CategoryThresholdCard,
  ThresholdBadge,
} from "../../src/components/expenses/ThresholdBadge";
import { useAppStore } from "../../src/store/useAppStore";
import {
  computeProjectFinancialSummary,
  formatPercentageLabel,
  formatThresholdLabel,
} from "../../src/utils/budgetMetrics";
import { formatVnd } from "../../src/utils/currency";

export default function DashboardScreen() {
  const router = useRouter();
  const {
    currentProject,
    currentProjectMembers,
    visibleScheduleStages,
    access,
  } = useAppStore();

  const activeCrewCount = currentProjectMembers.filter(
    (m) => m.status === "active"
  ).length;
  const pendingCrewCount = currentProjectMembers.filter(
    (m) => m.status === "invited"
  ).length;

  const financialSummary = useMemo(() => {
    if (!currentProject || !access.canReadWriteFinancialsAndAI) return null;
    return computeProjectFinancialSummary(currentProject);
  }, [currentProject, access.canReadWriteFinancialsAndAI]);

  if (!currentProject) {
    return null;
  }

  // Crew Leader Dashboard: strictly non-financial (BR-02, BR-03, NFR-03)
  if (!access.canReadWriteFinancialsAndAI || !financialSummary) {
    return (
      <View className="gap-4">
        <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border gap-3">
          <Text className="text-xl font-bold text-brand-navy">
            Project Overview
          </Text>
          <Text className="text-xs text-brand-textMuted">
            {currentProject.name} {"·"} Role: Crew Leader
          </Text>

          <View className="flex-row flex-wrap gap-2.5 pt-1">
            {access.canUpdateAssignedStages && (
              <Pressable
                onPress={() => router.push("/(app)/schedule" as any)}
                className="flex-1 min-w-[180px] bg-brand-blueLight border border-blue-200 rounded-xl p-4 gap-1"
              >
                <View className="flex-row items-center gap-2">
                  <Ionicons name="calendar-outline" size={16} color="#1E64FF" />
                  <Text className="text-sm font-bold text-brand-blue">
                    Assigned Stages ({visibleScheduleStages.length})
                  </Text>
                </View>
                <Text className="text-xs text-brand-textSecondary">
                  View and update progress on your assigned construction stages
                </Text>
              </Pressable>
            )}

            {access.canRecordAttendance && (
              <Pressable
                onPress={() => router.push("/(app)/attendance" as any)}
                className="flex-1 min-w-[180px] bg-emerald-50 border border-emerald-200 rounded-xl p-4 gap-1"
              >
                <View className="flex-row items-center gap-2">
                  <Ionicons name="people-outline" size={16} color="#059669" />
                  <Text className="text-sm font-bold text-emerald-800">
                    Worker Attendance
                  </Text>
                </View>
                <Text className="text-xs text-brand-textSecondary">
                  Record daily or hourly attendance for active workers
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  }

  const expenses = currentProject.expenses ?? [];
  const recentExpenses = expenses.slice(0, 5);
  const categoryNameById = new Map(
    currentProject.categories.map((c) => [c.id, c.name])
  );

  const stagesTotal = currentProject.stages.length;
  const stagesCompleted = currentProject.stages.filter(
    (s) => s.status === "completed"
  ).length;
  const inProgressStage = currentProject.stages.find(
    (s) => s.status === "in_progress"
  );

  return (
    <View className="gap-4">
      {/* Header & Quick Navigation */}
      <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border gap-4">
        <View className="flex-col md:flex-row md:items-center justify-between gap-3">
          <View className="flex-1">
            <Text className="text-xl font-bold text-brand-navy">
              Overview Dashboard
            </Text>
            <Text className="text-xs text-brand-textMuted mt-1">
              {currentProject.name} {"·"}{" "}
              {currentProject.projectType === "new_build"
                ? "New Build"
                : "Renovation"}
              {currentProject.startDate
                ? ` · Start ${currentProject.startDate}`
                : ""}
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-2">
            <Pressable
              onPress={() => router.push("/(app)/expenses" as any)}
              className="flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-brand-blue"
            >
              <Ionicons name="calculator-outline" size={15} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">
                Manage Budget & Expenses
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/(app)/schedule" as any)}
              className="flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-brand-border"
            >
              <Ionicons name="calendar-outline" size={15} color="#0F172A" />
              <Text className="text-xs font-bold text-brand-navy">
                Schedule
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Financial KPI Cards (FR-10, NFR-06, TC-F01-07) */}
        <View className="flex-row flex-wrap gap-2.5">
          <View className="flex-1 min-w-[155px] bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              PLANNED BUDGET
            </Text>
            <Text className="text-lg font-bold text-brand-navy mt-1">
              {formatVnd(financialSummary.totalPlannedBudget)}
            </Text>
            <Text className="text-[11px] text-brand-textMuted mt-0.5">
              Allocated: {formatVnd(financialSummary.totalAllocated)}
            </Text>
          </View>

          <View className="flex-1 min-w-[155px] bg-blue-50/70 border border-blue-200 rounded-xl p-3.5">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-blue">
              ACTUAL SPENT
            </Text>
            <Text className="text-lg font-bold text-brand-navy mt-1">
              {formatVnd(financialSummary.totalActualSpent)}
            </Text>
            <Text className="text-[11px] text-brand-textMuted mt-0.5">
              {formatPercentageLabel(financialSummary.spendingPercentage)} of
              planned budget
            </Text>
          </View>

          <View
            className={`flex-1 min-w-[155px] rounded-xl p-3.5 border ${
              financialSummary.remainingBalance < 0
                ? "bg-red-50/80 border-red-200"
                : "bg-emerald-50/70 border-emerald-200"
            }`}
          >
            <Text
              className={`text-[10px] font-bold uppercase tracking-wider ${
                financialSummary.remainingBalance < 0
                  ? "text-red-700"
                  : "text-emerald-800"
              }`}
            >
              REMAINING BALANCE
            </Text>
            <Text
              className={`text-lg font-bold mt-1 ${
                financialSummary.remainingBalance < 0
                  ? "text-red-700"
                  : "text-emerald-900"
              }`}
            >
              {formatVnd(financialSummary.remainingBalance)}
            </Text>
            <Text className="text-[11px] text-brand-textMuted mt-0.5">
              {expenses.length} recorded expense(s)
            </Text>
          </View>

          <View className="flex-1 min-w-[155px] bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 gap-1">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              BUDGET ALERT STATUS
            </Text>
            <View className="self-start mt-0.5">
              <ThresholdBadge
                state={financialSummary.overallAlertState}
                label={formatThresholdLabel(financialSummary.overallAlertState)}
              />
            </View>
            <Text className="text-[11px] text-brand-textMuted">
              {financialSummary.reachedCount} reached ·{" "}
              {financialSummary.warningCount} warning
            </Text>
          </View>
        </View>
      </View>

      {/* Over-allocation Warning Banner */}
      {financialSummary.overAllocatedBy > 0 && (
        <View className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex-row items-start gap-2.5">
          <Ionicons name="warning" size={18} color="#D97706" />
          <Text className="text-xs font-semibold text-amber-900 flex-1">
            Warning: Category allocations (
            {formatVnd(financialSummary.totalAllocated)}) exceed the total
            planned budget ({formatVnd(financialSummary.totalPlannedBudget)}) by{" "}
            {formatVnd(financialSummary.overAllocatedBy)}.
          </Text>
        </View>
      )}

      {/* Category Threshold Breakdown (85% Warning & 100% Reached/Overrun per BR-06, TC-F01-07/08) */}
      <View className="bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-3">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View>
            <Text className="text-base font-bold text-brand-navy">
              Category Spending & Thresholds
            </Text>
            <Text className="text-xs text-brand-textMuted mt-0.5">
              Normal (&lt;85%) · Warning (85%–99.9%) · Reached/Overrun (≥100%)
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/(app)/expenses" as any)}
            className="px-3 py-1.5 rounded-lg bg-brand-blueLight border border-blue-200"
          >
            <Text className="text-xs font-bold text-brand-blue">
              Open Expense Tracker
            </Text>
          </Pressable>
        </View>

        {expenses.length === 0 && (
          <View className="p-3.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex-row items-center gap-2.5">
            <Ionicons name="bar-chart-outline" size={18} color="#64748B" />
            <Text className="text-xs text-brand-textSecondary flex-1">
              No expenses recorded yet. Every category currently stands at 0 VND
              and Normal status.
            </Text>
          </View>
        )}

        <View className="gap-2.5">
          {financialSummary.categories.map((cat) => (
            <CategoryThresholdCard key={cat.categoryId} category={cat} />
          ))}
        </View>
      </View>

      {/* Secondary Row: Schedule Progress & Recent Expenses */}
      <View className="flex-col lg:flex-row gap-4">
        {/* Stage & Crew Summary */}
        <View className="flex-1 bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-3">
          <Text className="text-base font-bold text-brand-navy">
            Construction & Crew Summary
          </Text>

          <View className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 gap-2">
            <View className="flex-row justify-between items-center">
              <Text className="text-xs text-brand-textMuted">
                Stage Progress
              </Text>
              <Text className="text-xs font-bold text-brand-navy">
                {stagesCompleted}/{stagesTotal} completed
              </Text>
            </View>
            <View className="flex-row justify-between items-center">
              <Text className="text-xs text-brand-textMuted">
                Current Stage
              </Text>
              <Text className="text-xs font-semibold text-brand-blue">
                {inProgressStage
                  ? `#${inProgressStage.sequenceOrder} ${inProgressStage.name}`
                  : stagesTotal === 0
                  ? "No stages yet"
                  : "None in progress"}
              </Text>
            </View>
            <View className="flex-row justify-between items-center">
              <Text className="text-xs text-brand-textMuted">
                Active Crew Leaders
              </Text>
              <Text className="text-xs font-bold text-brand-navy">
                {activeCrewCount}
                {pendingCrewCount > 0 ? ` (${pendingCrewCount} pending)` : ""}
              </Text>
            </View>
          </View>
        </View>

        {/* Recent Expenses */}
        <View className="flex-1 bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-brand-navy">
              Recent Expenses
            </Text>
            <Pressable onPress={() => router.push("/(app)/expenses" as any)}>
              <Text className="text-xs font-bold text-brand-blue">
                View All
              </Text>
            </Pressable>
          </View>

          {recentExpenses.length === 0 ? (
            <View className="py-5 items-center border border-dashed border-brand-border rounded-xl">
              <Text className="text-xs text-brand-textMuted">
                No expenses logged for this project yet.
              </Text>
            </View>
          ) : (
            <View className="gap-2">
              {recentExpenses.map((exp) => (
                <View
                  key={exp.id}
                  className="flex-row items-center justify-between gap-2 py-2 px-3 rounded-xl bg-slate-50 border border-slate-200/70"
                >
                  <View className="flex-1 min-w-0">
                    <Text
                      numberOfLines={1}
                      className="text-xs font-bold text-brand-navy"
                    >
                      {exp.itemName}
                    </Text>
                    <Text className="text-[11px] text-brand-textMuted">
                      {categoryNameById.get(exp.categoryId) ?? "Category"} ·{" "}
                      {exp.transactionDate}
                    </Text>
                  </View>
                  <Text className="text-xs font-bold text-brand-navy shrink-0">
                    {formatVnd(exp.lineTotal)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}
