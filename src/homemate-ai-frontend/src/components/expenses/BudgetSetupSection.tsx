import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useAppStore } from "../../store/useAppStore";
import { Project } from "../../types/domain";
import {
  validateCategoryAmountInput,
  validateCategoryName,
  validateTotalBudgetInput,
} from "../../utils/budgetMetrics";
import { formatVnd } from "../../utils/currency";

interface Props {
  project: Project;
  onSuccess?: (info: string, warning?: string) => void;
}

export function BudgetSetupSection({ project, onSuccess }: Props) {
  const {
    saveBudgetSetup,
    addBudgetCategory,
    renameBudgetCategory,
    deleteBudgetCategory,
  } = useAppStore();

  const [totalBudgetInput, setTotalBudgetInput] = useState(
    project.totalPlannedBudget > 0 ? String(project.totalPlannedBudget) : ""
  );
  const [categoryAmounts, setCategoryAmounts] = useState<
    Record<string, string>
  >({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);

  // Add category state
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatAmount, setNewCatAmount] = useState("0");
  const [addCatError, setAddCatError] = useState<string | null>(null);

  // Delete confirmation state
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);

  useEffect(() => {
    setTotalBudgetInput(
      project.totalPlannedBudget > 0 ? String(project.totalPlannedBudget) : ""
    );
    const next: Record<string, string> = {};
    for (const c of project.categories) {
      next[c.id] = String(c.plannedAmount);
    }
    setCategoryAmounts(next);
    setFormError(null);
    setRenamingId(null);
    setRenameError(null);
    setAddCatError(null);
    setDeletingCatId(null);
  }, [project.id, project.totalPlannedBudget, project.categories]);

  const handleSaveBudget = async () => {
    if (isSaving) return;
    setFormError(null);

    const totalCheck = validateTotalBudgetInput(totalBudgetInput);
    if (!totalCheck.ok) {
      setFormError(totalCheck.error);
      return;
    }

    const parsedCategories: { id: string; plannedAmount: number }[] = [];
    for (const cat of project.categories) {
      const raw = categoryAmounts[cat.id] ?? "0";
      const amtCheck = validateCategoryAmountInput(raw, cat.name);
      if (!amtCheck.ok) {
        setFormError(amtCheck.error);
        return;
      }
      parsedCategories.push({ id: cat.id, plannedAmount: amtCheck.value });
    }

    setIsSaving(true);
    try {
      const res = await saveBudgetSetup({
        totalPlannedBudget: totalCheck.value,
        categories: parsedCategories,
      });
      if (!res.ok) {
        setFormError(res.error ?? "Could not save budget.");
        return;
      }
      onSuccess?.(res.info ?? "Budget and categories saved.", res.warning);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmRename = async (categoryId: string) => {
    setRenameError(null);
    const check = validateCategoryName(
      renameValue,
      project.categories,
      categoryId
    );
    if (!check.ok) {
      setRenameError(check.error);
      return;
    }
    const res = await renameBudgetCategory(categoryId, check.name);
    if (!res.ok) {
      setRenameError(res.error ?? "Could not rename category.");
      return;
    }
    setRenamingId(null);
    setRenameValue("");
    onSuccess?.(res.info ?? "Category renamed.");
  };

  const handleAddCategory = async () => {
    setAddCatError(null);
    const nameCheck = validateCategoryName(newCatName, project.categories);
    if (!nameCheck.ok) {
      setAddCatError(nameCheck.error);
      return;
    }
    const amtCheck = validateCategoryAmountInput(
      newCatAmount,
      "Planned amount"
    );
    if (!amtCheck.ok) {
      setAddCatError(amtCheck.error);
      return;
    }
    const res = await addBudgetCategory(nameCheck.name, amtCheck.value);
    if (!res.ok) {
      setAddCatError(res.error ?? "Could not add category.");
      return;
    }
    setNewCatName("");
    setNewCatAmount("0");
    setShowAddCategory(false);
    onSuccess?.(res.info ?? "Category added.", res.warning);
  };

  const handleDeleteCategory = async (categoryId: string) => {
    setFormError(null);
    const res = await deleteBudgetCategory(categoryId);
    setDeletingCatId(null);
    if (!res.ok) {
      setFormError(res.error ?? "Could not delete category.");
      return;
    }
    onSuccess?.(res.info ?? "Category deleted.");
  };

  return (
    <View className="bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="flex-1 min-w-[200px]">
          <Text className="text-base font-bold text-brand-navy">
            Budget & Category Setup
          </Text>
          <Text className="text-xs text-brand-textMuted mt-0.5">
            Set total planned budget and allocate whole VND amounts across
            categories
          </Text>
        </View>
        <Pressable
          onPress={() => {
            setShowAddCategory((v) => !v);
            setAddCatError(null);
          }}
          className="flex-row items-center gap-1 px-3 py-2 rounded-xl bg-brand-blueLight border border-blue-200"
        >
          <Ionicons name="add" size={14} color="#1E64FF" />
          <Text className="text-xs font-bold text-brand-blue">
            Add Category
          </Text>
        </Pressable>
      </View>

      {formError && (
        <View className="p-3 rounded-xl bg-red-50 border border-red-200 flex-row items-start gap-2">
          <Ionicons name="alert-circle" size={16} color="#DC2626" />
          <Text className="text-xs font-semibold text-red-700 flex-1">
            {formError}
          </Text>
        </View>
      )}

      {/* Total Planned Budget */}
      <View className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 gap-1.5">
        <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted">
          TOTAL PLANNED BUDGET (VND) *
        </Text>
        <TextInput
          value={totalBudgetInput}
          onChangeText={(val) => {
            setTotalBudgetInput(val);
            if (formError) setFormError(null);
          }}
          keyboardType="numeric"
          placeholder="e.g., 20,000,000"
          className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-white text-sm font-semibold text-brand-navy"
        />
        <Text className="text-[11px] text-brand-textMuted">
          Current saved total:{" "}
          {project.totalPlannedBudget > 0
            ? formatVnd(project.totalPlannedBudget)
            : "Not set (0 VND)"}
        </Text>
      </View>

      {/* Add Category Inline Panel */}
      {showAddCategory && (
        <View className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200 gap-3">
          <Text className="text-xs font-bold text-brand-navy">
            New Budget Category
          </Text>
          {addCatError && (
            <Text className="text-xs font-semibold text-red-700">
              {addCatError}
            </Text>
          )}
          <View className="flex-col sm:flex-row gap-2.5">
            <TextInput
              value={newCatName}
              onChangeText={setNewCatName}
              placeholder="Category name (e.g., Equipment)"
              className="flex-1 px-3 py-2 rounded-xl border border-brand-border bg-white text-xs text-brand-navy"
            />
            <TextInput
              value={newCatAmount}
              onChangeText={setNewCatAmount}
              keyboardType="numeric"
              placeholder="Planned VND (0+)"
              className="w-full sm:w-44 px-3 py-2 rounded-xl border border-brand-border bg-white text-xs text-brand-navy"
            />
          </View>
          <View className="flex-row justify-end gap-2">
            <Pressable
              onPress={() => setShowAddCategory(false)}
              className="px-3 py-1.5 rounded-lg bg-white border border-brand-border"
            >
              <Text className="text-xs font-bold text-brand-textSecondary">
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleAddCategory}
              className="px-3.5 py-1.5 rounded-lg bg-brand-blue"
            >
              <Text className="text-xs font-bold text-white">
                Save Category
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Category Rows */}
      <View className="gap-2.5">
        <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted">
          CATEGORY ALLOCATIONS ({project.categories.length})
        </Text>

        {project.categories.map((cat) => {
          const isRenaming = renamingId === cat.id;
          const isConfirmingDelete = deletingCatId === cat.id;
          const expenseCount = (project.expenses ?? []).filter(
            (e) => e.categoryId === cat.id
          ).length;

          return (
            <View
              key={cat.id}
              className="p-3 rounded-xl border border-brand-border bg-slate-50/70 gap-2"
            >
              {isRenaming ? (
                <View className="gap-2">
                  {renameError && (
                    <Text className="text-xs font-semibold text-red-700">
                      {renameError}
                    </Text>
                  )}
                  <View className="flex-row items-center gap-2">
                    <TextInput
                      value={renameValue}
                      onChangeText={(val) => {
                        setRenameValue(val);
                        if (renameError) setRenameError(null);
                      }}
                      placeholder="New category name"
                      className="flex-1 px-3 py-2 rounded-lg border border-brand-border bg-white text-xs font-semibold text-brand-navy"
                    />
                    <Pressable
                      onPress={() => handleConfirmRename(cat.id)}
                      className="px-3 py-2 rounded-lg bg-brand-blue"
                    >
                      <Text className="text-xs font-bold text-white">Save</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setRenamingId(null);
                        setRenameError(null);
                      }}
                      className="px-3 py-2 rounded-lg bg-white border border-brand-border"
                    >
                      <Text className="text-xs font-bold text-brand-textSecondary">
                        Cancel
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : isConfirmingDelete ? (
                <View className="flex-row flex-wrap items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-lg p-2">
                  <Text className="text-xs font-semibold text-red-800">
                    Delete category "{cat.name}"?
                  </Text>
                  <View className="flex-row gap-2">
                    <Pressable
                      onPress={() => setDeletingCatId(null)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-brand-border"
                    >
                      <Text className="text-xs font-bold text-brand-textSecondary">
                        Cancel
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteCategory(cat.id)}
                      className="px-2.5 py-1 rounded-lg bg-red-600"
                    >
                      <Text className="text-xs font-bold text-white">
                        Confirm
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View className="flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <View className="flex-1 min-w-[140px]">
                    <Text className="text-xs font-bold text-brand-navy">
                      {cat.name}
                    </Text>
                    <Text className="text-[11px] text-brand-textMuted">
                      Saved: {formatVnd(cat.plannedAmount)}
                      {expenseCount > 0 ? ` · ${expenseCount} expense(s)` : ""}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-2">
                    <TextInput
                      value={categoryAmounts[cat.id] ?? "0"}
                      onChangeText={(val) => {
                        setCategoryAmounts((prev) => ({
                          ...prev,
                          [cat.id]: val,
                        }));
                        if (formError) setFormError(null);
                      }}
                      keyboardType="numeric"
                      accessibilityLabel={`${cat.name} planned amount`}
                      className="w-36 px-3 py-2 rounded-xl border border-brand-border bg-white text-xs font-semibold text-brand-navy"
                    />
                    <Pressable
                      onPress={() => {
                        setRenamingId(cat.id);
                        setRenameValue(cat.name);
                        setRenameError(null);
                      }}
                      accessibilityLabel={`Rename ${cat.name}`}
                      className="px-2.5 py-2 rounded-lg bg-white border border-brand-border"
                    >
                      <Text className="text-[11px] font-bold text-brand-navy">
                        Rename
                      </Text>
                    </Pressable>
                    {expenseCount === 0 && (
                      <Pressable
                        onPress={() => setDeletingCatId(cat.id)}
                        accessibilityLabel={`Delete ${cat.name}`}
                        className="p-2 rounded-lg bg-red-50 border border-red-200"
                      >
                        <Ionicons
                          name="trash-outline"
                          size={13}
                          color="#DC2626"
                        />
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
            </View>
          );
        })}
      </View>

      <View className="flex-row justify-end pt-1">
        <Pressable
          onPress={handleSaveBudget}
          disabled={isSaving}
          className={`px-5 py-2.5 rounded-xl bg-brand-blue ${
            isSaving ? "opacity-60" : ""
          }`}
        >
          <Text className="text-xs font-bold text-white">
            {isSaving ? "Saving..." : "Save Budget & Categories"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
