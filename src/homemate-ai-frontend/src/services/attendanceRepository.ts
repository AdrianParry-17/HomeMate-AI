// Supabase access for F03 (workers, attendance, wages).
// Owners read the full tables (RLS: owner only). Crew leaders with the
// attendance permission read the restricted views worker_roster and
// attendance_sheet, which have no phone numbers, rates or wages (AC-08), and
// write through the RPC upsert_attendance, which checks the permission.
import { supabase } from "../lib/supabase";
import {
  AttendanceEntry,
  AttendanceRecord,
  AttendanceStatus,
  RateType,
  WageRow,
  Worker,
} from "../types/attendance";
import { ValidWorker } from "../utils/wages";

export interface Result<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

function fail<T>(error: unknown, fallback: string): Result<T> {
  return { ok: false, error: describeAttendanceError(error, fallback) };
}

// Database errors -> messages that say what to do.
export function describeAttendanceError(error: unknown, fallback: string): string {
  const message =
    typeof error === "object" && error && "message" in error
      ? String((error as { message: unknown }).message)
      : "";
  if (message.includes("FUTURE_DATE")) return "Attendance cannot be recorded for a future date.";
  if (message.includes("WORKER_INACTIVE")) return "This worker is deactivated and cannot get new attendance.";
  if (message.includes("WORKER_NOT_IN_PROJECT")) return "This worker does not belong to the project.";
  if (message.includes("FORBIDDEN") || message.includes("row-level security")) {
    return "You do not have permission to do this.";
  }
  if (message.includes("attendance_status_matches_rate_chk")) {
    return "The record does not match the worker's pay type (daily workers: full day, half day or absent; hourly workers: hours or absent).";
  }
  if (message.includes("attendance_units_chk")) return "Hours must be between 0.01 and 24.";
  if (message.includes("workers_phone_check") || message.includes("phone")) {
    return "Phone must be 10 digits starting with 0.";
  }
  if (message.includes("violates foreign key") && message.includes("attendance")) {
    return "This worker has attendance records and cannot be deleted. Deactivate them instead.";
  }
  if (message.includes("Failed to fetch") || message.includes("Network request failed")) {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return message ? `${fallback} (${message})` : fallback;
}

interface WorkerRow {
  id: string;
  project_id: string;
  full_name: string;
  phone?: string | null;
  trade: string;
  rate_type: RateType;
  agreed_rate?: number | null;
  is_active: boolean;
}

function mapWorker(r: WorkerRow): Worker {
  return {
    id: r.id,
    projectId: r.project_id,
    fullName: r.full_name,
    phone: r.phone ?? undefined,
    trade: r.trade,
    rateType: r.rate_type,
    agreedRate: r.agreed_rate == null ? undefined : Number(r.agreed_rate),
    isActive: r.is_active,
  };
}

// Owner: every worker, active and inactive. Crew: active workers from worker_roster.
export async function listWorkers(projectId: string, isOwner: boolean): Promise<Result<Worker[]>> {
  const query = isOwner
    ? supabase
      .from("workers")
      .select("id, project_id, full_name, phone, trade, rate_type, agreed_rate, is_active")
    : supabase.from("worker_roster").select("id, project_id, full_name, trade, rate_type, is_active");
  const { data, error } = await query.eq("project_id", projectId).order("full_name", { ascending: true });
  if (error) return fail(error, "Could not load the workers.");
  return { ok: true, data: ((data ?? []) as WorkerRow[]).map(mapWorker) };
}

export async function createWorker(projectId: string, w: ValidWorker): Promise<Result> {
  const { error } = await supabase.from("workers").insert({
    project_id: projectId,
    full_name: w.fullName,
    phone: w.phone,
    trade: w.trade,
    rate_type: w.rateType,
    agreed_rate: w.agreedRate,
  });
  return error ? fail(error, "Could not add the worker.") : { ok: true };
}

// A rate change only affects new records: the trigger froze the old rate on
// every existing record (BR-11).
export async function updateWorker(workerId: string, w: ValidWorker): Promise<Result> {
  const { error } = await supabase
    .from("workers")
    .update({
      full_name: w.fullName,
      phone: w.phone,
      trade: w.trade,
      rate_type: w.rateType,
      agreed_rate: w.agreedRate,
    })
    .eq("id", workerId);
  return error ? fail(error, "Could not update the worker.") : { ok: true };
}

// Soft deactivation (FR-18): history stays, no new attendance.
export async function setWorkerActive(workerId: string, isActive: boolean): Promise<Result> {
  const { error } = await supabase.from("workers").update({ is_active: isActive }).eq("id", workerId);
  return error ? fail(error, isActive ? "Could not reactivate the worker." : "Could not deactivate the worker.") : {
    ok: true,
  };
}

interface AttendanceRow {
  id: string;
  worker_id: string;
  work_date: string;
  status: AttendanceStatus;
  units: number | string;
  captured_rate?: number | null;
  rate_type_snapshot?: RateType | null;
  note?: string | null;
}

// Records of one date. Owner reads attendance_records (with the captured rate
// and pay type); crew reads attendance_sheet (no money).
export async function loadDay(
  projectId: string,
  workDate: string,
  isOwner: boolean
): Promise<Result<AttendanceRecord[]>> {
  const query = isOwner
    ? supabase
      .from("attendance_records")
      .select("id, worker_id, work_date, status, units, captured_rate, rate_type_snapshot, note")
    : supabase.from("attendance_sheet").select("id, worker_id, work_date, status, units, note");
  const { data, error } = await query.eq("project_id", projectId).eq("work_date", workDate);
  if (error) return fail(error, "Could not load the attendance.");
  return {
    ok: true,
    data: ((data ?? []) as AttendanceRow[]).map((r) => ({
      id: r.id,
      workerId: r.worker_id,
      workDate: r.work_date,
      status: r.status,
      units: Number(r.units),
      capturedRate: r.captured_rate == null ? undefined : Number(r.captured_rate),
      rateTypeSnapshot: r.rate_type_snapshot ?? undefined,
      note: r.note ?? undefined,
    })),
  };
}

// Saves one date for several workers in one call; an existing record for the
// same worker and date is updated (BR-10, UC-09 A2).
export async function saveDay(
  projectId: string,
  workDate: string,
  entries: AttendanceEntry[]
): Promise<Result<number>> {
  const { data, error } = await supabase.rpc("upsert_attendance", {
    p_project_id: projectId,
    p_work_date: workDate,
    p_entries: entries,
  });
  if (error) return fail(error, "Could not save the attendance.");
  return { ok: true, data: Number(data ?? entries.length) };
}

interface WageViewRow {
  worker_id: string;
  work_date: string;
  status: AttendanceStatus;
  units: number | string;
  captured_rate: number;
  estimated_wage: number;
}

// The API returns at most max_rows (1,000) rows per request, so the wage rows
// are read page by page; totals are only correct with every row of the period.
export const WAGE_PAGE_SIZE = 1000;
const WAGE_MAX_PAGES = 100;

// Wage rows for a period (owner only; v_attendance_wages uses the caller's RLS).
export async function loadWages(projectId: string, from: string, to: string): Promise<Result<WageRow[]>> {
  const rows: WageViewRow[] = [];
  for (let page = 0;; page++) {
    if (page === WAGE_MAX_PAGES) {
      return { ok: false, error: "The period has too many records. Choose a shorter period." };
    }
    const start = page * WAGE_PAGE_SIZE;
    const { data, error } = await supabase
      .from("v_attendance_wages")
      .select("worker_id, work_date, status, units, captured_rate, estimated_wage")
      .eq("project_id", projectId)
      .gte("work_date", from)
      .lte("work_date", to)
      // One record per worker and date, so this order is stable across pages.
      .order("work_date", { ascending: true })
      .order("worker_id", { ascending: true })
      .range(start, start + WAGE_PAGE_SIZE - 1);
    if (error) return fail(error, "Could not load the wage summary.");
    const batch = (data ?? []) as WageViewRow[];
    rows.push(...batch);
    if (batch.length < WAGE_PAGE_SIZE) break;
  }
  return {
    ok: true,
    data: rows.map((r) => ({
      workerId: r.worker_id,
      workDate: r.work_date,
      status: r.status,
      units: Number(r.units),
      capturedRate: Number(r.captured_rate),
      estimatedWage: Number(r.estimated_wage),
    })),
  };
}
