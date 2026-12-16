import {
  BudgetCategory,
  Expense,
  Project,
} from "../types/domain";
import { parseVndInput } from "./currency";
import { parseFlexibleDateToIso } from "./dates";

export const CATEGORY_NAME_MAX = 60;
export const EXPENSE_ITEM_MAX = 200;
export const EXPENSE_UNIT_MAX = 30;
export const EXPENSE_NOTE_MAX = 1000;
export const MAX_EXPENSE_QUANTITY = 999_999_999.999;

export type ThresholdState = "normal" | "warning" | "reached";

export interface CategorySpendingSummary {
  categoryId: string;
  name: string;
  plannedAmount: number;
  actualSpent: number;
  remaining: number;
  ratio: number;
  percentage: number;
  thresholdState: ThresholdState;
  thresholdLabel: string;
}

export interface ProjectFinancialSummary {
  totalPlannedBudget: number;
  totalAllocated: number;
  totalActualSpent: number;
  remainingBalance: number;
  overAllocatedBy: number;
  spendingPercentage: number;
  overallAlertState: ThresholdState;
  warningCount: number;
  reachedCount: number;
  categories: CategorySpendingSummary[];
}

export interface ExpenseFormInput {
  itemName: string;
  categoryId: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  transactionDate: string;
  stageId?: string;
  note?: string;
}

export interface NormalizedExpenseData {
  itemName: string;
  categoryId: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  lineTotal: number;
  transactionDate: string;
  stageId?: string;
  note?: string;
}

export interface ExpenseFilterCriteria {
  searchQuery?: string;
  categoryId?: string; // "all" | categoryId
  stageId?: string; // "all" | "none" | stageId
  dateFrom?: string; // YYYY-MM-DD or DD/MM/YYYY
  dateTo?: string; // YYYY-MM-DD or DD/MM/YYYY
}

/**
 * Matches SQL view `v_category_spending` (BR-06, FR-11, AC-04):
 * - planned = 0 and spent = 0 -> normal
 * - planned = 0 and spent > 0 -> reached
 * - spent >= planned -> reached
 * - spent * 100 >= planned * 85 -> warning
 * - otherwise -> normal
 */
export function computeThresholdState(
  plannedAmount: number,
  actualSpent: number
): ThresholdState {
  const planned = Math.round(Number.isFinite(plannedAmount) ? plannedAmount : 0);
  const spent = Math.round(Number.isFinite(actualSpent) ? actualSpent : 0);

  if (planned <= 0 && spent <= 0) return "normal";
  if (planned <= 0) return "reached";
  if (spent >= planned) return "reached";
  if (spent * 100 >= planned * 85) return "warning";
  return "normal";
}

export function formatThresholdLabel(state: ThresholdState): string {
  switch (state) {
    case "normal":
      return "Normal";
    case "warning":
      return "Warning";
    case "reached":
      return "Reached/Overrun";
  }
}

export function formatRatioPercentage(
  actualSpent: number,
  plannedAmount: number
): number {
  if (plannedAmount <= 0) {
    return actualSpent > 0 ? 100 : 0;
  }
  return Number(((actualSpent / plannedAmount) * 100).toFixed(1));
}

export function formatPercentageLabel(percentage: number): string {
  if (!Number.isFinite(percentage)) return "0%";
  return Number.isInteger(percentage)
    ? `${percentage}%`
    : `${percentage.toFixed(1)}%`;
}

export function computeLineTotalVnd(
  quantity: number,
  unitPrice: number
): number {
  if (!Number.isFinite(quantity) || !Number.isFinite(unitPrice)) return 0;
  return Math.round(quantity * unitPrice);
}

export function computeProjectFinancialSummary(
  project: Pick<Project, "totalPlannedBudget" | "categories" | "expenses">
): ProjectFinancialSummary {
  const expenses = project.expenses ?? [];
  const spentByCategory = new Map<string, number>();

  let totalActualSpent = 0;
  for (const exp of expenses) {
    const line = Math.round(Number.isFinite(exp.lineTotal) ? exp.lineTotal : 0);
    totalActualSpent += line;
    spentByCategory.set(
      exp.categoryId,
      (spentByCategory.get(exp.categoryId) ?? 0) + line
    );
  }

  let totalAllocated = 0;
  let warningCount = 0;
  let reachedCount = 0;

  const categories: CategorySpendingSummary[] = project.categories.map((cat) => {
    const plannedAmount = Math.round(
      Number.isFinite(cat.plannedAmount) ? cat.plannedAmount : 0
    );
    const actualSpent = spentByCategory.get(cat.id) ?? 0;
    totalAllocated += plannedAmount;

    const thresholdState = computeThresholdState(plannedAmount, actualSpent);
    if (thresholdState === "warning") warningCount += 1;
    if (thresholdState === "reached") reachedCount += 1;

    const ratio =
      plannedAmount > 0 ? actualSpent / plannedAmount : actualSpent > 0 ? 1 : 0;
    const percentage = formatRatioPercentage(actualSpent, plannedAmount);

    return {
      categoryId: cat.id,
      name: cat.name,
      plannedAmount,
      actualSpent,
      remaining: plannedAmount - actualSpent,
      ratio,
      percentage,
      thresholdState,
      thresholdLabel: formatThresholdLabel(thresholdState),
    };
  });

  const totalPlannedBudget = Math.round(
    Number.isFinite(project.totalPlannedBudget) ? project.totalPlannedBudget : 0
  );
  const remainingBalance = totalPlannedBudget - totalActualSpent;
  const overAllocatedBy =
    totalPlannedBudget > 0 && totalAllocated > totalPlannedBudget
      ? totalAllocated - totalPlannedBudget
      : 0;
  const spendingPercentage = formatRatioPercentage(
    totalActualSpent,
    totalPlannedBudget
  );

  let overallAlertState: ThresholdState = "normal";
  if (
    reachedCount > 0 ||
    (totalPlannedBudget > 0 && totalActualSpent >= totalPlannedBudget)
  ) {
    overallAlertState = "reached";
  } else if (
    warningCount > 0 ||
    (totalPlannedBudget > 0 && totalActualSpent * 100 >= totalPlannedBudget * 85)
  ) {
    overallAlertState = "warning";
  }

  return {
    totalPlannedBudget,
    totalAllocated,
    totalActualSpent,
    remainingBalance,
    overAllocatedBy,
    spendingPercentage,
    overallAlertState,
    warningCount,
    reachedCount,
    categories,
  };
}

export function validateTotalBudgetInput(
  raw: string
): { ok: true; value: number } | { ok: false; error: string } {
  const parsed = parseVndInput(raw);
  if (parsed === null || parsed <= 0) {
    return {
      ok: false,
      error:
        "Total planned budget must be a whole positive VND amount greater than 0.",
    };
  }
  return { ok: true, value: parsed };
}

export function validateCategoryAmountInput(
  raw: string,
  categoryLabel = "Category amount"
): { ok: true; value: number } | { ok: false; error: string } {
  const parsed = parseVndInput(raw);
  if (parsed === null || parsed < 0) {
    return {
      ok: false,
      error: `${categoryLabel} must be a whole VND integer (0 or greater).`,
    };
  }
  return { ok: true, value: parsed };
}

export function validateCategoryName(
  name: string,
  existingCategories: Pick<BudgetCategory, "id" | "name">[],
  editingCategoryId?: string
): { ok: true; name: string } | { ok: false; error: string } {
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > CATEGORY_NAME_MAX) {
    return {
      ok: false,
      error: `Category name must be between 1 and ${CATEGORY_NAME_MAX} characters.`,
    };
  }
  const conflict = existingCategories.some(
    (c) =>
      c.id !== editingCategoryId &&
      c.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
  if (conflict) {
    return {
      ok: false,
      error: `Category name "${trimmed}" already exists in this project.`,
    };
  }
  return { ok: true, name: trimmed };
}

/**
 * Validates positive quantity with up to 3 decimal places (numeric(12,3), BR-05).
 */
export function parsePositiveQuantity(raw: string): number | null {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0 || num > MAX_EXPENSE_QUANTITY) {
    return null;
  }
  return num;
}

export function validateExpenseInput(
  input: ExpenseFormInput,
  validCategoryIds: string[]
): { ok: true; data: NormalizedExpenseData } | { ok: false; error: string } {
  const itemName = input.itemName.trim();
  if (itemName.length < 1 || itemName.length > EXPENSE_ITEM_MAX) {
    return {
      ok: false,
      error: `Item name is required and must be at most ${EXPENSE_ITEM_MAX} characters.`,
    };
  }

  const categoryId = input.categoryId.trim();
  if (!categoryId || !validCategoryIds.includes(categoryId)) {
    return {
      ok: false,
      error: "Category is required.",
    };
  }

  const quantity = parsePositiveQuantity(input.quantity);
  if (quantity === null) {
    return {
      ok: false,
      error:
        "Quantity must be greater than 0 with at most 3 decimal places (e.g., 50 or 0.001).",
    };
  }

  const unit = input.unit.trim();
  if (unit.length < 1 || unit.length > EXPENSE_UNIT_MAX) {
    return {
      ok: false,
      error: `Unit is required and must be at most ${EXPENSE_UNIT_MAX} characters.`,
    };
  }

  const unitPrice = parseVndInput(input.unitPrice);
  if (unitPrice === null || unitPrice <= 0) {
    return {
      ok: false,
      error:
        "Unit price must be a whole positive VND integer greater than 0 (no decimals).",
    };
  }

  const transactionDate = parseFlexibleDateToIso(input.transactionDate);
  if (!transactionDate) {
    return {
      ok: false,
      error:
        "Transaction date is required (use YYYY-MM-DD or DD/MM/YYYY format).",
    };
  }

  const note = input.note?.trim();
  if (note && note.length > EXPENSE_NOTE_MAX) {
    return {
      ok: false,
      error: `Note must be at most ${EXPENSE_NOTE_MAX} characters.`,
    };
  }

  const stageId = input.stageId?.trim() || undefined;
  const lineTotal = computeLineTotalVnd(quantity, unitPrice);

  return {
    ok: true,
    data: {
      itemName,
      categoryId,
      quantity,
      unit,
      unitPrice,
      lineTotal,
      transactionDate,
      stageId,
      note: note || undefined,
    },
  };
}

export function filterExpenses(
  expenses: Expense[],
  criteria: ExpenseFilterCriteria
): Expense[] {
  const query = criteria.searchQuery?.trim().toLowerCase() ?? "";
  const categoryId = criteria.categoryId ?? "all";
  const stageId = criteria.stageId ?? "all";
  const fromIso = criteria.dateFrom?.trim()
    ? parseFlexibleDateToIso(criteria.dateFrom)
    : null;
  const toIso = criteria.dateTo?.trim()
    ? parseFlexibleDateToIso(criteria.dateTo)
    : null;

  return expenses
    .filter((exp) => {
      if (categoryId !== "all" && exp.categoryId !== categoryId) {
        return false;
      }
      if (stageId === "none") {
        if (exp.stageId) return false;
      } else if (stageId !== "all" && exp.stageId !== stageId) {
        return false;
      }
      if (fromIso && exp.transactionDate < fromIso) {
        return false;
      }
      if (toIso && exp.transactionDate > toIso) {
        return false;
      }
      if (query) {
        const matchName = exp.itemName.toLowerCase().includes(query);
        const matchNote = exp.note?.toLowerCase().includes(query) ?? false;
        const matchUnit = exp.unit.toLowerCase().includes(query);
        if (!matchName && !matchNote && !matchUnit) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.transactionDate !== b.transactionDate) {
        return b.transactionDate.localeCompare(a.transactionDate);
      }
      return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    });
}
