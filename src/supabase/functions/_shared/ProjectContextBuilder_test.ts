import { assert, assertEquals, assertFalse, assertStringIncludes, assertThrows } from "@std/assert";
import { PiiSanitizer } from "./PiiSanitizer.ts";
import { estimateTokens, ProjectContextBuilder } from "./ProjectContextBuilder.ts";
import { p3Snapshot } from "./test_fixtures.ts";

const sanitizer = new PiiSanitizer();

Deno.test("build() refuses to run before sanitize() (ADR-006)", () => {
  assertThrows(() => ProjectContextBuilder.fromSnapshot(p3Snapshot()).build());
});

Deno.test("the context sent to the AI has no phone or e-mail, only worker aliases (NFR-07)", () => {
  const ctx = ProjectContextBuilder.fromSnapshot(p3Snapshot()).sanitize(sanitizer).build();
  assertFalse(ctx.json.includes("0912 345 678"));
  assertFalse(ctx.json.includes("tho.test@example.com"));
  assertStringIncludes(ctx.json, "Worker_01 (Mason)");
  assertStringIncludes(ctx.json, "412500000"); // amounts are untouched
});

Deno.test("lists missing records (UC-10 A1)", () => {
  const ctx = ProjectContextBuilder.fromSnapshot(p3Snapshot()).sanitize(sanitizer).build();
  assertEquals(ctx.missingRecords, ["Construction stages"]);

  const empty = ProjectContextBuilder.fromSnapshot({}).sanitize(sanitizer).build();
  assertEquals(empty.missingRecords, [
    "Project budget",
    "Construction stages",
    "Recorded expenses",
    "Worker attendance in the last 30 days",
  ]);
});

Deno.test("trims the oldest chat turns first, then the oldest expenses (ADR-004)", () => {
  const snap = p3Snapshot();
  snap.recent_chat = Array.from({ length: 6 }, (_, i) => ({
    role: i % 2 === 0 ? "user" as const : "assistant" as const,
    content: `turn ${i} ` + "x".repeat(400),
  }));
  snap.recent_expenses = Array.from({ length: 10 }, (_, i) => ({
    item_name: `Expense ${i}`,
    category: "Materials",
    line_total: 1_000_000,
    transaction_date: `2026-12-${String(15 - i).padStart(2, "0")}`,
    note: "y".repeat(200),
  }));

  const ctx = ProjectContextBuilder.fromSnapshot(snap).sanitize(sanitizer).limitTokens(700).build();
  assert(ctx.estimatedTokens <= 700, `got ${ctx.estimatedTokens} tokens`);
  assertEquals(ctx.snapshot.recent_chat.length, 0); // all chat dropped before expenses
  assert(ctx.snapshot.recent_expenses.length > 0);
  assertEquals(ctx.snapshot.recent_expenses[0].item_name, "Expense 0"); // newest expense kept
});

Deno.test("a normal P3 snapshot fits in 2,000 tokens without trimming", () => {
  const ctx = ProjectContextBuilder.fromSnapshot(p3Snapshot()).sanitize(sanitizer).build();
  assertEquals(ctx.snapshot.recent_chat.length, 2);
  assert(ctx.estimatedTokens === estimateTokens(ctx.json) && ctx.estimatedTokens < 2000);
});

Deno.test("labour totals are computed in code, not by the AI", () => {
  const ctx = ProjectContextBuilder.fromSnapshot(p3Snapshot()).sanitize(sanitizer).build();
  assertEquals(ctx.snapshot.totals, {
    labour_last_30_days_wage: 27_055_000,
    labour_last_30_days_days: 26.5,
    labour_last_30_days_hours: 208,
    labour_last_30_days_workers: 2,
    category_closest_to_limit: "Materials",
    categories_at_or_over_limit: [],
  });
});

Deno.test("category usage is computed in code, not by the AI", () => {
  const snap = p3Snapshot();
  snap.categories.push({ name: "Fees", planned: 0, spent: 5_000_000, state: "reached" });
  snap.categories.push({ name: "Roof", planned: 10_000_000, spent: 12_000_000, state: "reached" });
  const ctx = ProjectContextBuilder.fromSnapshot(snap).sanitize(sanitizer).build();
  const materials = ctx.snapshot.categories.find((c) => c.name === "Materials");
  assertEquals(materials?.used_percent, 68.8);
  assertEquals(materials?.remaining, 187_500_000);
  assertEquals(ctx.snapshot.categories.find((c) => c.name === "Fees")?.used_percent, null);
  assertEquals(ctx.snapshot.totals?.category_closest_to_limit, "Roof");
  assertEquals(ctx.snapshot.totals?.categories_at_or_over_limit, ["Roof"]);
});
