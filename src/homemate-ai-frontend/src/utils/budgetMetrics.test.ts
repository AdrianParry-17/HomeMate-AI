import { describe, expect, it } from "vitest";
import { BudgetCategory, Expense } from "../types/domain";
import {
  computeLineTotalVnd,
  computeProjectFinancialSummary,
  computeThresholdState,
  filterExpenses,
  formatPercentageLabel,
  formatThresholdLabel,
  validateCategoryAmountInput,
  validateCategoryName,
  validateExpenseInput,
  validateTotalBudgetInput,
} from "./budgetMetrics";

const SEED_C_CATEGORIES: BudgetCategory[] = [
  { id: "c1", projectId: "p1", name: "Rough Construction", plannedAmount: 10_000_000 },
  { id: "c2", projectId: "p1", name: "Finishing", plannedAmount: 6_000_000 },
  { id: "c3", projectId: "p1", name: "Labour", plannedAmount: 3_000_000 },
  { id: "c4", projectId: "p1", name: "Contingency", plannedAmount: 1_000_000 },
];

describe("F01 Budget, Expenses & Thresholds (TC-F01-01 to TC-F01-09)", () => {
  it("TC-F01-01: computes planned, spent, and remaining totals after budget setup", () => {
    const summary = computeProjectFinancialSummary({
      totalPlannedBudget: 20_000_000,
      categories: SEED_C_CATEGORIES,
      expenses: [],
    });

    expect(summary.totalPlannedBudget).toBe(20_000_000);
    expect(summary.totalAllocated).toBe(20_000_000);
    expect(summary.totalActualSpent).toBe(0);
    expect(summary.remainingBalance).toBe(20_000_000);
    expect(summary.overAllocatedBy).toBe(0);
    expect(summary.categories.every((c) => c.thresholdState === "normal")).toBe(true);
  });

  it("TC-F01-02: validates total budget and category amounts at boundaries", () => {
    expect(validateTotalBudgetInput("-1").ok).toBe(false);
    expect(validateTotalBudgetInput("0").ok).toBe(false);
    expect(validateTotalBudgetInput("15000000.5").ok).toBe(false);
    expect(validateTotalBudgetInput("abc").ok).toBe(false);
    expect(validateTotalBudgetInput("").ok).toBe(false);

    const validOne = validateTotalBudgetInput("1");
    expect(validOne.ok).toBe(true);
    if (validOne.ok) expect(validOne.value).toBe(1);

    expect(validateCategoryAmountInput("-1", "Contingency").ok).toBe(false);
    const catZero = validateCategoryAmountInput("0", "Contingency");
    expect(catZero.ok).toBe(true);
    if (catZero.ok) expect(catZero.value).toBe(0);

    const catOne = validateCategoryAmountInput("1", "Contingency");
    expect(catOne.ok).toBe(true);
    if (catOne.ok) expect(catOne.value).toBe(1);
  });

  it("TC-F01-03: detects category warning on lower allocation, over-allocation warning, and duplicate category names", () => {
    const updatedCats: BudgetCategory[] = [
      { id: "c1", projectId: "p1", name: "Rough Construction", plannedAmount: 9_000_000 },
      { id: "c2", projectId: "p1", name: "Finishing", plannedAmount: 8_000_000 },
      { id: "c3", projectId: "p1", name: "Labour", plannedAmount: 3_000_000 },
      { id: "c4", projectId: "p1", name: "Contingency", plannedAmount: 1_000_000 },
    ];
    const expenses: Expense[] = [
      {
        id: "e1",
        projectId: "p1",
        categoryId: "c1",
        itemName: "Concrete",
        quantity: 1,
        unit: "batch",
        unitPrice: 8_000_000,
        lineTotal: 8_000_000,
        transactionDate: "2026-12-01",
      },
    ];

    const summary = computeProjectFinancialSummary({
      totalPlannedBudget: 20_000_000,
      categories: updatedCats,
      expenses,
    });

    const rough = summary.categories.find((c) => c.categoryId === "c1")!;
    expect(rough.percentage).toBe(88.9);
    expect(rough.thresholdState).toBe("warning");
    expect(summary.totalAllocated).toBe(21_000_000);
    expect(summary.overAllocatedBy).toBe(1_000_000);

    expect(validateCategoryName("Nhân công", SEED_C_CATEGORIES, "c3").ok).toBe(true);
    expect(validateCategoryName("Finishing", SEED_C_CATEGORIES, "c4").ok).toBe(false);
  });

  it("TC-F01-04 & TC-F01-06: calculates line totals and updates summary on add, edit, and delete", () => {
    const validIds = SEED_C_CATEGORIES.map((c) => c.id);
    const e1Input = validateExpenseInput(
      {
        itemName: "Xi măng PCB40",
        categoryId: "c1",
        quantity: "50",
        unit: "bao",
        unitPrice: "95,000",
        transactionDate: "01/12/2026",
        stageId: "s2",
        note: "Đợt 1",
      },
      validIds
    );
    expect(e1Input.ok).toBe(true);
    if (!e1Input.ok) return;
    expect(e1Input.data.lineTotal).toBe(4_750_000);
    expect(e1Input.data.transactionDate).toBe("2026-12-01");

    const e2Input = validateExpenseInput(
      {
        itemName: "Thép D10",
        categoryId: "c1",
        quantity: "120",
        unit: "kg",
        unitPrice: "18,500",
        transactionDate: "02/12/2026",
      },
      validIds
    );
    expect(e2Input.ok).toBe(true);
    if (!e2Input.ok) return;
    expect(e2Input.data.lineTotal).toBe(2_220_000);

    const expenses: Expense[] = [
      { id: "e1", projectId: "p1", ...e1Input.data },
      { id: "e2", projectId: "p1", ...e2Input.data },
    ];

    const afterAdd = computeProjectFinancialSummary({
      totalPlannedBudget: 20_000_000,
      categories: SEED_C_CATEGORIES,
      expenses,
    });
    expect(afterAdd.totalActualSpent).toBe(6_970_000);
    expect(afterAdd.remainingBalance).toBe(13_030_000);
    expect(afterAdd.categories[0].percentage).toBe(69.7);
    expect(afterAdd.categories[0].thresholdState).toBe("normal");

    // TC-F01-06 step 1: Edit e1 quantity 50 -> 60
    const editedLineTotal = computeLineTotalVnd(60, 95_000);
    expect(editedLineTotal).toBe(5_700_000);
    const afterEdit = computeProjectFinancialSummary({
      totalPlannedBudget: 20_000_000,
      categories: SEED_C_CATEGORIES,
      expenses: [
        { ...expenses[0], quantity: 60, lineTotal: editedLineTotal },
        expenses[1],
      ],
    });
    expect(afterEdit.totalActualSpent).toBe(7_920_000);
    expect(afterEdit.remainingBalance).toBe(12_080_000);

    // TC-F01-06 step 4: Delete e2
    const afterDelete = computeProjectFinancialSummary({
      totalPlannedBudget: 20_000_000,
      categories: SEED_C_CATEGORIES,
      expenses: [{ ...expenses[0], quantity: 60, lineTotal: editedLineTotal }],
    });
    expect(afterDelete.totalActualSpent).toBe(5_700_000);
    expect(afterDelete.remainingBalance).toBe(14_300_000);
  });

  it("TC-F01-05: rejects invalid expense inputs and accepts boundary valid inputs", () => {
    const validIds = SEED_C_CATEGORIES.map((c) => c.id);
    const base = {
      itemName: "Xi măng PCB40",
      categoryId: "c1",
      quantity: "50",
      unit: "bao",
      unitPrice: "95000",
      transactionDate: "01/12/2026",
    };

    // Rejected cases a, c, d, e, g, h, i, j, k
    expect(validateExpenseInput({ ...base, quantity: "0" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, quantity: "-1" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, quantity: "1.0005" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, unitPrice: "0" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, unitPrice: "1000.5" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, itemName: "" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, categoryId: "" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, unit: "" }, validIds).ok).toBe(false);
    expect(validateExpenseInput({ ...base, transactionDate: "" }, validIds).ok).toBe(false);

    // Accepted boundary cases b and f
    const caseB = validateExpenseInput({ ...base, quantity: "0.001" }, validIds);
    expect(caseB.ok).toBe(true);
    if (caseB.ok) expect(caseB.data.lineTotal).toBe(95);

    const caseF = validateExpenseInput({ ...base, unitPrice: "1" }, validIds);
    expect(caseF.ok).toBe(true);
    if (caseF.ok) expect(caseF.data.lineTotal).toBe(50);
  });

  it("TC-F01-07: computes accurate dashboard metrics for zero expenses and multi-category expenses", () => {
    const emptySummary = computeProjectFinancialSummary({
      totalPlannedBudget: 0,
      categories: SEED_C_CATEGORIES.map((c) => ({ ...c, plannedAmount: 0 })),
      expenses: [],
    });
    expect(Number.isNaN(emptySummary.spendingPercentage)).toBe(false);
    expect(emptySummary.totalActualSpent).toBe(0);
    expect(emptySummary.categories.every((c) => c.thresholdState === "normal")).toBe(true);

    const summary = computeProjectFinancialSummary({
      totalPlannedBudget: 20_000_000,
      categories: SEED_C_CATEGORIES,
      expenses: [
        {
          id: "1",
          projectId: "p1",
          categoryId: "c1",
          itemName: "A",
          quantity: 1,
          unit: "lot",
          unitPrice: 7_000_000,
          lineTotal: 7_000_000,
          transactionDate: "2026-12-01",
        },
        {
          id: "2",
          projectId: "p1",
          categoryId: "c2",
          itemName: "B",
          quantity: 1,
          unit: "lot",
          unitPrice: 6_000_000,
          lineTotal: 6_000_000,
          transactionDate: "2026-12-02",
        },
        {
          id: "3",
          projectId: "p1",
          categoryId: "c3",
          itemName: "C",
          quantity: 1,
          unit: "lot",
          unitPrice: 1_500_000,
          lineTotal: 1_500_000,
          transactionDate: "2026-12-03",
        },
      ],
    });

    expect(summary.totalActualSpent).toBe(14_500_000);
    expect(summary.remainingBalance).toBe(5_500_000);
    expect(formatPercentageLabel(summary.categories[0].percentage)).toBe("70%");
    expect(summary.categories[0].thresholdState).toBe("normal");
    expect(formatPercentageLabel(summary.categories[1].percentage)).toBe("100%");
    expect(summary.categories[1].thresholdState).toBe("reached");
    expect(formatPercentageLabel(summary.categories[2].percentage)).toBe("50%");
    expect(summary.categories[2].thresholdState).toBe("normal");
    expect(summary.categories[3].thresholdState).toBe("normal");
  });

  it("TC-F01-08: transitions threshold indicators strictly at 85% and 100%", () => {
    const planned = 10_000_000;
    expect(computeThresholdState(planned, 8_499_999)).toBe("normal");
    expect(computeThresholdState(planned, 8_500_000)).toBe("warning");
    expect(computeThresholdState(planned, 9_999_999)).toBe("warning");
    expect(computeThresholdState(planned, 10_000_000)).toBe("reached");
    expect(computeThresholdState(planned, 10_000_001)).toBe("reached");

    // 0 VND category boundary
    expect(computeThresholdState(0, 0)).toBe("normal");
    expect(computeThresholdState(0, 1)).toBe("reached");

    expect(formatThresholdLabel("normal")).toBe("Normal");
    expect(formatThresholdLabel("warning")).toBe("Warning");
    expect(formatThresholdLabel("reached")).toBe("Reached/Overrun");
  });

  it("TC-F01-09: filters expense history by category, inclusive dates, stage, and combinations", () => {
    const rows: Expense[] = [
      {
        id: "E1",
        projectId: "p1",
        categoryId: "c1",
        stageId: "S2",
        itemName: "Item 1",
        quantity: 1,
        unit: "lot",
        unitPrice: 1_000_000,
        lineTotal: 1_000_000,
        transactionDate: "2026-12-01",
      },
      {
        id: "E2",
        projectId: "p1",
        categoryId: "c1",
        itemName: "Item 2",
        quantity: 1,
        unit: "lot",
        unitPrice: 2_000_000,
        lineTotal: 2_000_000,
        transactionDate: "2026-12-05",
      },
      {
        id: "E3",
        projectId: "p1",
        categoryId: "c2",
        stageId: "S3",
        itemName: "Item 3",
        quantity: 1,
        unit: "lot",
        unitPrice: 3_000_000,
        lineTotal: 3_000_000,
        transactionDate: "2026-12-03",
      },
      {
        id: "E4",
        projectId: "p1",
        categoryId: "c3",
        stageId: "S2",
        itemName: "Item 4",
        quantity: 1,
        unit: "lot",
        unitPrice: 4_000_000,
        lineTotal: 4_000_000,
        transactionDate: "2026-12-06",
      },
    ];

    expect(filterExpenses(rows, { categoryId: "c1" }).map((e) => e.id).sort()).toEqual(["E1", "E2"]);
    expect(
      filterExpenses(rows, { dateFrom: "02/12/2026", dateTo: "05/12/2026" })
        .map((e) => e.id)
        .sort()
    ).toEqual(["E2", "E3"]);
    expect(filterExpenses(rows, { stageId: "S2" }).map((e) => e.id).sort()).toEqual(["E1", "E4"]);
    expect(
      filterExpenses(rows, { categoryId: "c1", stageId: "S2" }).map((e) => e.id)
    ).toEqual(["E1"]);
    expect(filterExpenses(rows, {}).length).toBe(4);
  });
});
