import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { BudgetSetupSection } from "../../src/components/expenses/BudgetSetupSection";
import { ExpenseFormModal } from "../../src/components/expenses/ExpenseFormModal";
import { CategoryThresholdCard } from "../../src/components/expenses/ThresholdBadge";
import { useAppStore } from "../../src/store/useAppStore";
import { Expense } from "../../src/types/domain";
import {
  computeProjectFinancialSummary,
  filterExpenses,
} from "../../src/utils/budgetMetrics";
import { formatVnd } from "../../src/utils/currency";

export default function ExpensesScreen() {
  const { currentProject, access, deleteExpense } = useAppStore();

  const [setupOpen, setSetupOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [bannerMsg, setBannerMsg] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);
  const [setupWarning, setSetupWarning] = useState<string | null>(null);

  // FR-12 / TC-F01-09: Expense History Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    setBannerMsg(null);
    setSetupWarning(null);
    setConfirmDeleteId(null);
    // Open budget setup automatically when the project has no budget yet (Seed C0)
    setSetupOpen((currentProject?.totalPlannedBudget ?? 0) === 0);
  }, [currentProject?.id, currentProject?.totalPlannedBudget]);

  const summary = useMemo(() => {
    if (!currentProject) return null;
    return computeProjectFinancialSummary(currentProject);
  }, [currentProject]);

  const allExpenses = useMemo(
    () => currentProject?.expenses ?? [],
    [currentProject?.expenses]
  );

  const filteredExpenses = useMemo(
    () =>
      filterExpenses(allExpenses, {
        searchQuery,
        categoryId: categoryFilter,
        stageId: stageFilter,
        dateFrom,
        dateTo,
      }),
    [allExpenses, searchQuery, categoryFilter, stageFilter, dateFrom, dateTo]
  );

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.lineTotal, 0),
    [filteredExpenses]
  );

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "all" ||
    stageFilter !== "all" ||
    dateFrom.trim() !== "" ||
    dateTo.trim() !== "";

  // BR-02 / BR-03: Owner-only access
  if (!access.canReadWriteFinancialsAndAI || !currentProject || !summary) {
    return (
      <View className="bg-white p-6 rounded-2xl border border-brand-border items-center">
        <Ionicons name="lock-closed-outline" size={28} color="#64748B" />
        <Text className="text-base font-bold text-brand-navy mt-2 text-center">
          Expense Tracker Restricted
        </Text>
        <Text className="text-xs text-brand-textMuted mt-1 text-center max-w-[340px]">
          Only the Household Owner can view or manage project budgets and
          expenses.
        </Text>
      </View>
    );
  }

  const categoryNameById = new Map(
    currentProject.categories.map((c) => [c.id, c.name])
  );
  const stageLabelById = new Map(
    currentProject.stages.map((s) => [s.id, `#${s.sequenceOrder} ${s.name}`])
  );

  const handleClearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setStageFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  const handleConfirmDelete = async (expenseId: string) => {
    setBannerMsg(null);
    const res = await deleteExpense(expenseId);
    setConfirmDeleteId(null);
    if (!res.ok) {
      setBannerMsg({
        type: "error",
        text: res.error ?? "Failed to delete expense.",
      });
      return;
    }
    setBannerMsg({
      type: "info",
      text: res.info ?? "Expense deleted.",
    });
  };

  const overAllocationBanner =
    summary.overAllocatedBy > 0
      ? `Warning: Category allocations (${formatVnd(
          summary.totalAllocated
        )}) exceed the total planned budget (${formatVnd(
          summary.totalPlannedBudget
        )}) by ${formatVnd(summary.overAllocatedBy)}.`
      : setupWarning;

  return (
    <View className="gap-4">
      {/* Header & Primary Actions */}
      <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border gap-4">
        <View className="flex-col md:flex-row md:items-center justify-between gap-3">
          <View className="flex-1">
            <Text className="text-xl font-bold text-brand-navy">
              Expense Tracker
            </Text>
            <Text className="text-xs text-brand-textMuted mt-1">
              {currentProject.name} {"·"} Manage budget allocations, expenses,
              and spending thresholds
            </Text>
          </View>

          <View className="flex-row flex-wrap items-center gap-2">
            <Pressable
              onPress={() => setSetupOpen((v) => !v)}
              className={`flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl border ${
                setupOpen
                  ? "bg-brand-blueLight border-brand-blue"
                  : "bg-white border-brand-border"
              }`}
            >
              <Ionicons
                name="wallet-outline"
                size={15}
                color={setupOpen ? "#1E64FF" : "#0F172A"}
              />
              <Text
                className={`text-xs font-bold ${
                  setupOpen ? "text-brand-blue" : "text-brand-navy"
                }`}
              >
                {setupOpen ? "Hide Budget Setup" : "Budget & Categories"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                setBannerMsg(null);
                setEditingExpense(null);
                setFormOpen(true);
              }}
              className="flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-brand-blue"
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">Add Expense</Text>
            </Pressable>
          </View>
        </View>

        {/* Financial Summary Strip (unaffected by table filters per TC-F01-09) */}
        <View className="flex-row flex-wrap gap-2.5">
          <View className="flex-1 min-w-[140px] bg-slate-50 border border-slate-200/80 rounded-xl p-3">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              PLANNED BUDGET
            </Text>
            <Text className="text-base font-bold text-brand-navy mt-0.5">
              {formatVnd(summary.totalPlannedBudget)}
            </Text>
          </View>

          <View className="flex-1 min-w-[140px] bg-slate-50 border border-slate-200/80 rounded-xl p-3">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              TOTAL ALLOCATED
            </Text>
            <Text
              className={`text-base font-bold mt-0.5 ${
                summary.overAllocatedBy > 0
                  ? "text-amber-700"
                  : "text-brand-navy"
              }`}
            >
              {formatVnd(summary.totalAllocated)}
            </Text>
          </View>

          <View className="flex-1 min-w-[140px] bg-blue-50/70 border border-blue-200 rounded-xl p-3">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-blue">
              TOTAL SPENT
            </Text>
            <Text className="text-base font-bold text-brand-navy mt-0.5">
              {formatVnd(summary.totalActualSpent)}
            </Text>
          </View>

          <View
            className={`flex-1 min-w-[140px] rounded-xl p-3 border ${
              summary.remainingBalance < 0
                ? "bg-red-50/80 border-red-200"
                : "bg-emerald-50/70 border-emerald-200"
            }`}
          >
            <Text
              className={`text-[10px] font-bold uppercase tracking-wider ${
                summary.remainingBalance < 0
                  ? "text-red-700"
                  : "text-emerald-800"
              }`}
            >
              REMAINING BALANCE
            </Text>
            <Text
              className={`text-base font-bold mt-0.5 ${
                summary.remainingBalance < 0
                  ? "text-red-700"
                  : "text-emerald-900"
              }`}
            >
              {formatVnd(summary.remainingBalance)}
            </Text>
          </View>
        </View>
      </View>

      {/* Feedback Banner */}
      {bannerMsg && (
        <View
          className={`p-3.5 rounded-xl border ${
            bannerMsg.type === "error"
              ? "bg-red-50 border-red-200"
              : "bg-emerald-50 border-emerald-200"
          }`}
        >
          <Text
            className={`text-xs font-semibold ${
              bannerMsg.type === "error" ? "text-red-700" : "text-emerald-800"
            }`}
          >
            {bannerMsg.text}
          </Text>
        </View>
      )}

      {/* Over-allocation Warning Banner (UC-03 E2, TC-F01-03) */}
      {overAllocationBanner && (
        <View className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex-row items-start gap-2.5">
          <Ionicons name="warning" size={18} color="#D97706" />
          <Text className="text-xs font-semibold text-amber-900 flex-1 leading-relaxed">
            {overAllocationBanner}
          </Text>
        </View>
      )}

      {/* Budget & Category Setup Panel (TC-F01-01..03) */}
      {setupOpen && (
        <BudgetSetupSection
          project={currentProject}
          onSuccess={(info, warning) => {
            setBannerMsg({ type: "info", text: info });
            setSetupWarning(warning ?? null);
          }}
        />
      )}

      {/* Category Distribution & Threshold Bars (BR-06, FR-11) */}
      <View className="bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-3">
        <Text className="text-base font-bold text-brand-navy">
          Category Breakdown & Thresholds
        </Text>
        <View className="gap-2.5">
          {summary.categories.map((cat) => (
            <CategoryThresholdCard key={cat.categoryId} category={cat} />
          ))}
        </View>
      </View>

      {/* Expense History & Filtering (FR-12, TC-F01-09) */}
      <View className="bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-4">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View>
            <Text className="text-base font-bold text-brand-navy">
              Expense History ({filteredExpenses.length}
              {hasActiveFilters ? ` of ${allExpenses.length}` : ""})
            </Text>
            <Text className="text-xs text-brand-textMuted mt-0.5">
              {hasActiveFilters
                ? `Filtered subtotal: ${formatVnd(filteredTotal)} (Project totals remain unchanged)`
                : "Filter by keyword, category, stage, or inclusive date range"}
            </Text>
          </View>

          {hasActiveFilters && (
            <Pressable
              onPress={handleClearFilters}
              className="flex-row items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 border border-brand-border"
            >
              <Ionicons name="close-circle-outline" size={14} color="#475569" />
              <Text className="text-xs font-bold text-brand-textSecondary">
                Clear Filters
              </Text>
            </Pressable>
          )}
        </View>

        {/* Filter Controls */}
        <View className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 gap-3">
          {/* Search & Date Range */}
          <View className="flex-col md:flex-row gap-2.5">
            <View className="flex-1">
              <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted mb-1">
                SEARCH ITEM OR NOTE
              </Text>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search item name, unit, or note..."
                className="px-3 py-2 rounded-xl border border-brand-border bg-white text-xs text-brand-navy"
              />
            </View>
            <View className="flex-row gap-2">
              <View className="flex-1 md:w-40">
                <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted mb-1">
                  FROM DATE
                </Text>
                <TextInput
                  value={dateFrom}
                  onChangeText={setDateFrom}
                  placeholder="DD/MM/YYYY"
                  className="px-3 py-2 rounded-xl border border-brand-border bg-white text-xs text-brand-navy"
                />
              </View>
              <View className="flex-1 md:w-40">
                <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted mb-1">
                  TO DATE
                </Text>
                <TextInput
                  value={dateTo}
                  onChangeText={setDateTo}
                  placeholder="DD/MM/YYYY"
                  className="px-3 py-2 rounded-xl border border-brand-border bg-white text-xs text-brand-navy"
                />
              </View>
            </View>
          </View>

          {/* Category Filter Chips */}
          <View className="gap-1.5">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              FILTER BY CATEGORY
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              <Pressable
                onPress={() => setCategoryFilter("all")}
                className={`px-3 py-1.5 rounded-lg border ${
                  categoryFilter === "all"
                    ? "bg-brand-blueLight border-brand-blue"
                    : "bg-white border-brand-border"
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    categoryFilter === "all"
                      ? "text-brand-blue"
                      : "text-brand-textSecondary"
                  }`}
                >
                  All Categories
                </Text>
              </Pressable>
              {currentProject.categories.map((cat) => {
                const active = categoryFilter === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-lg border ${
                      active
                        ? "bg-brand-blueLight border-brand-blue"
                        : "bg-white border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        active ? "text-brand-blue" : "text-brand-textSecondary"
                      }`}
                    >
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Stage Filter Chips */}
          {currentProject.stages.length > 0 && (
            <View className="gap-1.5">
              <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
                FILTER BY STAGE
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                <Pressable
                  onPress={() => setStageFilter("all")}
                  className={`px-3 py-1.5 rounded-lg border ${
                    stageFilter === "all"
                      ? "bg-brand-blueLight border-brand-blue"
                      : "bg-white border-brand-border"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      stageFilter === "all"
                        ? "text-brand-blue"
                        : "text-brand-textSecondary"
                    }`}
                  >
                    All Stages
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setStageFilter("none")}
                  className={`px-3 py-1.5 rounded-lg border ${
                    stageFilter === "none"
                      ? "bg-brand-blueLight border-brand-blue"
                      : "bg-white border-brand-border"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      stageFilter === "none"
                        ? "text-brand-blue"
                        : "text-brand-textSecondary"
                    }`}
                  >
                    Unassigned
                  </Text>
                </Pressable>
                {[...currentProject.stages]
                  .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
                  .map((st) => {
                    const active = stageFilter === st.id;
                    return (
                      <Pressable
                        key={st.id}
                        onPress={() => setStageFilter(st.id)}
                        className={`px-3 py-1.5 rounded-lg border ${
                          active
                            ? "bg-brand-blueLight border-brand-blue"
                            : "bg-white border-brand-border"
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            active
                              ? "text-brand-blue"
                              : "text-brand-textSecondary"
                          }`}
                        >
                          #{st.sequenceOrder} {st.name}
                        </Text>
                      </Pressable>
                    );
                  })}
              </View>
            </View>
          )}
        </View>

        {/* Expense List */}
        {filteredExpenses.length === 0 ? (
          <View className="py-8 px-4 items-center border border-dashed border-brand-border rounded-xl">
            <Ionicons name="receipt-outline" size={26} color="#64748B" />
            <Text className="text-sm font-bold text-brand-navy mt-2 text-center">
              {allExpenses.length === 0
                ? "No Expenses Recorded Yet"
                : "No Expenses Match Your Filters"}
            </Text>
            <Text className="text-xs text-brand-textMuted mt-1 text-center max-w-[320px]">
              {allExpenses.length === 0
                ? "Add your first material or labour expense to start tracking spending against your budget."
                : "Try adjusting or clearing your active filters."}
            </Text>
          </View>
        ) : (
          <View className="gap-2.5">
            {filteredExpenses.map((exp) => {
              const catName =
                categoryNameById.get(exp.categoryId) ?? "Unknown Category";
              const stageName = exp.stageId
                ? stageLabelById.get(exp.stageId)
                : undefined;
              const isConfirming = confirmDeleteId === exp.id;

              return (
                <View
                  key={exp.id}
                  className="border border-brand-border rounded-xl p-3.5 bg-white gap-2"
                >
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 min-w-0">
                      <Text className="text-sm font-bold text-brand-navy">
                        {exp.itemName}
                      </Text>
                      <View className="flex-row flex-wrap items-center gap-1.5 mt-1">
                        <View className="px-2 py-0.5 rounded-md bg-brand-blueLight border border-blue-200">
                          <Text className="text-[11px] font-semibold text-brand-blue">
                            {catName}
                          </Text>
                        </View>
                        {stageName && (
                          <View className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200">
                            <Text className="text-[11px] font-semibold text-brand-textSecondary">
                              {stageName}
                            </Text>
                          </View>
                        )}
                        <Text className="text-[11px] text-brand-textMuted">
                          {exp.transactionDate}
                        </Text>
                      </View>
                    </View>

                    <View className="items-end shrink-0">
                      <Text className="text-sm font-bold text-brand-navy">
                        {formatVnd(exp.lineTotal)}
                      </Text>
                      <Text className="text-[11px] text-brand-textMuted mt-0.5">
                        {exp.quantity} {exp.unit} × {formatVnd(exp.unitPrice)}
                      </Text>
                    </View>
                  </View>

                  {exp.note ? (
                    <Text className="text-xs text-brand-textSecondary bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/70">
                      Note: {exp.note}
                    </Text>
                  ) : null}

                  {isConfirming ? (
                    <View className="flex-row flex-wrap items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl p-2.5 mt-1">
                      <Text className="text-xs font-semibold text-red-800">
                        Delete "{exp.itemName}" ({formatVnd(exp.lineTotal)})?
                      </Text>
                      <View className="flex-row items-center gap-2">
                        <Pressable
                          onPress={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-brand-border"
                        >
                          <Text className="text-xs font-bold text-brand-textSecondary">
                            Cancel
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleConfirmDelete(exp.id)}
                          className="px-3 py-1.5 rounded-lg bg-red-600"
                        >
                          <Text className="text-xs font-bold text-white">
                            Confirm Delete
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View className="flex-row justify-end gap-2 pt-1 border-t border-slate-100">
                      <Pressable
                        onPress={() => {
                          setBannerMsg(null);
                          setEditingExpense(exp);
                          setFormOpen(true);
                        }}
                        accessibilityLabel={`Edit ${exp.itemName}`}
                        className="flex-row items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 border border-brand-border"
                      >
                        <Ionicons
                          name="create-outline"
                          size={13}
                          color="#0F172A"
                        />
                        <Text className="text-xs font-bold text-brand-navy">
                          Edit
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => setConfirmDeleteId(exp.id)}
                        accessibilityLabel={`Delete ${exp.itemName}`}
                        className="flex-row items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200"
                      >
                        <Ionicons
                          name="trash-outline"
                          size={13}
                          color="#DC2626"
                        />
                        <Text className="text-xs font-bold text-red-700">
                          Delete
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </View>

      <ExpenseFormModal
        visible={formOpen}
        editingExpense={editingExpense}
        onClose={() => {
          setEditingExpense(null);
          setFormOpen(false);
        }}
        onSaved={(msg) => setBannerMsg({ type: "info", text: msg })}
      />
    </View>
  );
}
