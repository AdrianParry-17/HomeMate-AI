// F03 worker and attendance types (UC-08, UC-09, FR-17..FR-20).
export type RateType = "daily" | "hourly";
export type AttendanceStatus = "absent" | "half_day" | "full_day" | "hourly";

// Full worker profile: owner only (workers table, RLS owner-only).
export interface Worker {
  id: string;
  projectId: string;
  fullName: string;
  phone?: string;
  trade: string;
  rateType: RateType;
  agreedRate?: number; // undefined for crew leaders (worker_roster has no rates)
  isActive: boolean;
}

// One saved attendance record for a worker and a date.
export interface AttendanceRecord {
  id: string;
  workerId: string;
  workDate: string; // YYYY-MM-DD
  status: AttendanceStatus;
  units: number; // days (0 / 0.5 / 1) or hours (0.01..24)
  capturedRate?: number; // owner only; rate frozen when the record was created (BR-11)
  rateTypeSnapshot?: RateType; // owner only; pay type frozen with the rate (the DB keeps it on update)
  note?: string;
}

// One row of the wage summary (v_attendance_wages, owner only).
export interface WageRow {
  workerId: string;
  workDate: string;
  status: AttendanceStatus;
  units: number;
  capturedRate: number;
  estimatedWage: number;
}

// What the attendance form holds for one worker before saving.
export interface AttendanceDraft {
  workerId: string;
  choice: "" | "full_day" | "half_day" | "absent" | "hours";
  hoursText: string; // used when choice = "hours"
}

// Payload item for the RPC upsert_attendance.
export interface AttendanceEntry {
  worker_id: string;
  status: AttendanceStatus;
  hours?: number;
}
