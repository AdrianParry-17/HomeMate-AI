// MOCK DATA for unit tests only. Nothing here touches Supabase or Gemini.
// P3_SNAPSHOT imitates what get_ai_project_context returns for P3
// "Go Vap renovation" with the team seed (src/supabase/seeds), cut down to a
// few rows. The PII note and "Worker_01 (Mason)" come from that seed.
import { AuthContext } from "./EdgeHandler.ts";
import { ProjectSnapshot } from "./ProjectContextBuilder.ts";

export const OWNER_ID = "00000000-0000-0000-0000-0000000000a1"; // owner1 in the seed
export const CREW_ID = "00000000-0000-0000-0000-0000000000c1"; // crew1 in the seed
export const P3_ID = "00000000-0000-0000-0000-0000000000b3";

export const PII_NOTE = "call 0912 345 678 or tho.test@example.com";

export function p3Snapshot(): ProjectSnapshot {
  return {
    project: { type: "renovation", floors: null, area_m2: null, target_start: null, target_end: null },
    budget: {
      total_planned_amount: 1_850_000_000,
      total_actual_spent: 524_000_000,
      remaining_balance: 1_326_000_000,
      total_allocated: 1_850_000_000,
    },
    categories: [
      { name: "Rough Construction", planned: 700_000_000, spent: 40_000_000, state: "normal" },
      { name: "Finishing", planned: 350_000_000, spent: 50_000_000, state: "normal" },
      { name: "Labour", planned: 150_000_000, spent: 20_000_000, state: "normal" },
      { name: "Contingency", planned: 50_000_000, spent: 1_500_000, state: "normal" },
      { name: "Materials", planned: 600_000_000, spent: 412_500_000, state: "normal" },
    ],
    stages: [],
    recent_expenses: [
      {
        item_name: "Plumbing fixtures",
        category: "Finishing",
        line_total: 4_500_000,
        transaction_date: "2026-12-15",
        note: PII_NOTE,
      },
      { item_name: "Cement", category: "Materials", line_total: 8_250_000, transaction_date: "2026-12-14" },
      {
        item_name: "Steel bar",
        category: "Materials",
        line_total: 8_500_000,
        transaction_date: "2026-12-13",
      },
    ],
    labour_last_30_days: [
      { worker: "Worker_01 (Mason)", units: 26.5, unit: "days", estimated_wage: 14_575_000 },
      { worker: "Worker_04 (Plumber)", units: 208, unit: "hours", estimated_wage: 12_480_000 },
    ],
    recent_chat: [
      { role: "user", content: "How much have I spent?" },
      { role: "assistant", content: "You have spent 524,000,000 VND." },
    ],
  };
}

// Builds an authenticator that skips JWT checks and returns a fixed context.
export function fakeAuth<Ctx extends AuthContext>(ctx: Ctx | Error): (req: Request) => Promise<Ctx> {
  return () => (ctx instanceof Error ? Promise.reject(ctx) : Promise.resolve(ctx));
}

export function postJson(body: unknown): Request {
  return new Request("http://localhost/fn", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer test" },
    body: JSON.stringify(body),
  });
}
