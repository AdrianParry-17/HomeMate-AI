// F03 rules in plain TypeScript, so they can be unit tested (C1) and used by
// the attendance screen. The database enforces the same rules (BR-09..BR-11);
// these checks give the user an inline error before anything is sent.
import {
  AttendanceDraft,
  AttendanceEntry,
  AttendanceRecord,
  AttendanceStatus,
  RateType,
  WageRow,
  Worker,
} from "../types/attendance";
import { formatVnd, parseVndInput } from "./currency";

export const MAX_HOURS = 24;
export const MIN_HOURS = 0.01;
const PHONE_RE = /^0[0-9]{9}$/; // workers.phone check constraint
const NAME_MAX = 100; // workers.full_name
const TRADE_MAX = 50; // workers.trade

// ---------------------------------------------------------------------------
// Wage calculation (FR-20, AC-07, BR-11)
// ---------------------------------------------------------------------------

// Units stored for a status: absent 0, half day 0.5, full day 1, hourly = hours.
export function unitsFor(status: AttendanceStatus, hours?: number): number {
  switch (status) {
    case "absent":
      return 0;
    case "half_day":
      return 0.5;
    case "full_day":
      return 1;
    case "hourly":
      return hours ?? 0;
  }
}

// Same formula as the database view v_attendance_wages: round(units * rate),
// in whole VND. Rounding to 2 decimals first avoids float noise such as
// 0.1 * 3 = 0.30000000000000004.
export function computeWage(units: number, rate: number): number {
  return Math.round(Math.round(units * rate * 100) / 100);
}

export interface WorkerWageTotal {
  workerId: string;
  records: number;
  days: number; // daily units in the period
  hours: number; // hourly units in the period
  total: number; // VND
}

// Totals per worker and for the project, only for rows inside [from, to].
export function summarizeWages(
  rows: WageRow[],
  from: string,
  to: string
): { byWorker: WorkerWageTotal[]; projectTotal: number } {
  const map = new Map<string, WorkerWageTotal>();
  for (const r of rows) {
    if (r.workDate < from || r.workDate > to) continue;
    const t = map.get(r.workerId) ?? { workerId: r.workerId, records: 0, days: 0, hours: 0, total: 0 };
    t.records += 1;
    if (r.status === "hourly") t.hours = round2(t.hours + r.units);
    else t.days = round2(t.days + r.units);
    t.total += r.estimatedWage;
    map.set(r.workerId, t);
  }
  const byWorker = [...map.values()];
  return { byWorker, projectTotal: byWorker.reduce((s, t) => s + t.total, 0) };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatRate(rate: number | undefined, type: RateType): string {
  if (rate === undefined) return type === "daily" ? "Paid per day" : "Paid per hour";
  return `${formatVnd(rate)}/${type === "daily" ? "day" : "hour"}`;
}

// ---------------------------------------------------------------------------
// Input checks
// ---------------------------------------------------------------------------

// Hours for an hourly worker: 0.01 to 24, at most 2 decimals (numeric(4,2)).
// 0 is refused: the user records "Absent" instead (TD-04, TC-F03-06).
export function parseHours(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const text = raw.trim().replace(",", ".");
  if (!text) return { ok: false, error: "Enter the hours worked." };
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return { ok: false, error: "Hours must be a number with at most 2 decimals." };
  }
  const value = Number(text);
  if (value === 0) return { ok: false, error: "0 hours is not allowed. Choose Absent instead." };
  if (value < MIN_HOURS || value > MAX_HOURS) {
    return { ok: false, error: `Hours must be between ${MIN_HOURS} and ${MAX_HOURS}.` };
  }
  return { ok: true, value };
}

export interface WorkerFormInput {
  fullName: string;
  phone: string;
  trade: string;
  rateType: RateType | "";
  agreedRate: string;
}

export interface ValidWorker {
  fullName: string;
  phone: string | null;
  trade: string;
  rateType: RateType;
  agreedRate: number;
}

// FR-17, BR-05, UC-08 E1. Returns one message per invalid field.
export function validateWorkerInput(
  input: WorkerFormInput
): { ok: true; data: ValidWorker } | { ok: false; errors: Partial<Record<keyof WorkerFormInput, string>> } {
  const errors: Partial<Record<keyof WorkerFormInput, string>> = {};
  const fullName = input.fullName.trim();
  const trade = input.trade.trim();
  const phone = input.phone.trim().replace(/[\s.-]/g, "");

  if (!fullName) errors.fullName = "Full name is required.";
  else if (fullName.length > NAME_MAX) errors.fullName = `Full name must be at most ${NAME_MAX} characters.`;

  if (!trade) errors.trade = "Trade is required.";
  else if (trade.length > TRADE_MAX) errors.trade = `Trade must be at most ${TRADE_MAX} characters.`;

  if (phone && !PHONE_RE.test(phone)) {
    errors.phone = "Phone must be 10 digits starting with 0 (for example 0901234567).";
  }

  if (input.rateType !== "daily" && input.rateType !== "hourly") {
    errors.rateType = "Choose daily or hourly pay.";
  }

  const rate = parseVndInput(input.agreedRate);
  if (rate === null || rate < 1) errors.agreedRate = "Agreed rate must be a whole VND amount of at least 1.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      fullName,
      phone: phone || null,
      trade,
      rateType: input.rateType as RateType,
      agreedRate: rate as number,
    },
  };
}

// FR-19: attendance only for today or earlier, in Asia/Ho_Chi_Minh.
export function isFutureDate(isoDate: string, todayIso: string): boolean {
  return isoDate > todayIso;
}

// ---------------------------------------------------------------------------
// Attendance form -> RPC payload
// ---------------------------------------------------------------------------

// Turns the form rows into upsert_attendance entries. Rows left empty are
// skipped (TC-F03-05 step 2). A row whose choice does not fit the worker's
// pay type, or with invalid hours, is reported and nothing is saved.
export function buildAttendanceEntries(
  drafts: AttendanceDraft[],
  workers: Worker[]
): { entries: AttendanceEntry[]; errors: Record<string, string> } {
  const byId = new Map(workers.map((w) => [w.id, w]));
  const entries: AttendanceEntry[] = [];
  const errors: Record<string, string> = {};

  for (const d of drafts) {
    if (!d.choice) continue;
    const w = byId.get(d.workerId);
    if (!w) continue;
    if (!w.isActive) {
      errors[d.workerId] = "This worker is deactivated.";
      continue;
    }
    if (d.choice === "absent") {
      entries.push({ worker_id: w.id, status: "absent" });
    } else if (w.rateType === "daily") {
      if (d.choice === "hours") {
        errors[d.workerId] = "A daily worker is recorded as full day, half day or absent.";
      } else {
        entries.push({ worker_id: w.id, status: d.choice });
      }
    } else if (d.choice !== "hours") {
      errors[d.workerId] = "An hourly worker is recorded in hours or as absent.";
    } else {
      const h = parseHours(d.hoursText);
      if (h.ok) entries.push({ worker_id: w.id, status: "hourly", hours: h.value });
      else errors[d.workerId] = h.error;
    }
  }
  return { entries, errors };
}

// Pay type that applies to a worker's row on a date. A saved record keeps the
// pay type it was created with (the database trigger never changes
// rate_type_snapshot), so after an owner switches a worker between daily and
// hourly pay, existing records are still edited with their original type.
// Owners read the snapshot; crew leaders cannot, so it is inferred from the
// saved status ("absent" fits both types, so the current type is used).
export function recordedRateType(worker: Worker, record?: AttendanceRecord): RateType {
  if (!record) return worker.rateType;
  if (record.rateTypeSnapshot) return record.rateTypeSnapshot;
  if (record.status === "hourly") return "hourly";
  if (record.status === "full_day" || record.status === "half_day") return "daily";
  return worker.rateType;
}

// Workers as they apply to one date: each worker's pay type is the one of
// their saved record on that date, if any.
export function workersForDate(workers: Worker[], records: AttendanceRecord[]): Worker[] {
  const byWorker = new Map(records.map((r) => [r.workerId, r]));
  return workers.map((w) => {
    const rateType = recordedRateType(w, byWorker.get(w.id));
    return rateType === w.rateType ? w : { ...w, rateType };
  });
}

// Workers whose saved record on a date has a different pay type from the
// worker's current one. upsert_attendance cannot change such a record: the
// insert row gets the current pay type from the trigger and fails
// attendance_status_matches_rate_chk before ON CONFLICT turns it into an
// update. The screen shows these rows read-only and leaves them out of the
// save, so the other workers of that date can still be saved.
export function payTypeChangedIds(workers: Worker[], records: AttendanceRecord[]): Set<string> {
  const byId = new Map(workers.map((w) => [w.id, w]));
  const ids = new Set<string>();
  for (const r of records) {
    const w = byId.get(r.workerId);
    if (w && recordedRateType(w, r) !== w.rateType) ids.add(w.id);
  }
  return ids;
}

// Wage preview for one form row (owner only). An existing record keeps the
// rate captured when it was created (BR-11, TC-F03-03 step 6); a new record
// uses the worker's current agreed rate.
export function previewWage(
  draft: AttendanceDraft,
  worker: Worker,
  capturedRate?: number
): number | null {
  const rate = capturedRate ?? worker.agreedRate;
  if (rate === undefined || !draft.choice) return null;
  if (draft.choice === "absent") return 0;
  if (draft.choice === "hours") {
    const h = parseHours(draft.hoursText);
    return h.ok ? computeWage(h.value, rate) : null;
  }
  return computeWage(unitsFor(draft.choice), rate);
}
