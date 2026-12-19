// C1 (SCRUM-79): wages and money calculations for F03. Expected values come
// from the PA4 test cases TC-F03-01..10 and AC-07 (Seed D: W1 daily 500,000,
// W2 hourly 50,000, W3 inactive daily 400,000, W4 daily 300,000).
import { describe, expect, it } from "vitest";
import { AttendanceDraft, AttendanceRecord, WageRow, Worker } from "../types/attendance";
import {
  buildAttendanceEntries,
  computeWage,
  formatRate,
  isFutureDate,
  parseHours,
  payTypeChangedIds,
  previewWage,
  recordedRateType,
  summarizeWages,
  unitsFor,
  validateWorkerInput,
  workersForDate,
} from "./wages";

const W1: Worker = { id: "w1", projectId: "p1", fullName: "Nguyễn Văn Ba", trade: "Mason", rateType: "daily", agreedRate: 500_000, isActive: true };
const W2: Worker = { id: "w2", projectId: "p1", fullName: "Trần Thị Bốn", trade: "Helper", rateType: "hourly", agreedRate: 50_000, isActive: true };
const W3: Worker = { id: "w3", projectId: "p1", fullName: "Lê Văn Năm", trade: "Electrician", rateType: "daily", agreedRate: 400_000, isActive: false };
const W4: Worker = { id: "w4", projectId: "p1", fullName: "Bùi Văn Tám", trade: "Labourer", rateType: "daily", agreedRate: 300_000, isActive: true };
const SEED_D = [W1, W2, W3, W4];

const draft = (workerId: string, choice: AttendanceDraft["choice"], hoursText = ""): AttendanceDraft => ({
  workerId,
  choice,
  hoursText,
});

const wageRow = (workerId: string, workDate: string, status: WageRow["status"], units: number, rate: number): WageRow => ({
  workerId,
  workDate,
  status,
  units,
  capturedRate: rate,
  estimatedWage: computeWage(units, rate),
});

describe("unitsFor and computeWage (BR-09, FR-20)", () => {
  it("maps each status to its units", () => {
    expect(unitsFor("absent")).toBe(0);
    expect(unitsFor("half_day")).toBe(0.5);
    expect(unitsFor("full_day")).toBe(1);
    expect(unitsFor("hourly", 7.5)).toBe(7.5);
  });

  it("computes whole-VND wages like v_attendance_wages", () => {
    expect(computeWage(1, 500_000)).toBe(500_000);
    expect(computeWage(0.5, 300_000)).toBe(150_000); // TC-F03-05: W4 half day
    expect(computeWage(8, 50_000)).toBe(400_000); // TC-F03-03 step 1
    expect(computeWage(0.01, 50_000)).toBe(500); // TC-F03-06: 0.01 h
    expect(computeWage(24, 50_000)).toBe(1_200_000); // TC-F03-06: 24 h
    expect(computeWage(0, 500_000)).toBe(0); // absent
  });

  it("rounds to the nearest VND and avoids floating-point noise", () => {
    expect(computeWage(0.5, 333_333)).toBe(166_667); // 166,666.5 rounds up
    expect(computeWage(0.1 + 0.2, 10)).toBe(3); // 0.30000000000000004 h
    expect(computeWage(1.25, 33_333)).toBe(41_666); // 41,666.25 rounds down
  });
});

describe("summarizeWages (AC-07, TC-F03-09)", () => {
  // W1: full day 30/11 and 01/12..04/12, half day 05/12, full day 06/12; W2: 8 h on 01/12.
  const rows: WageRow[] = [
    wageRow("w1", "2026-11-30", "full_day", 1, 500_000),
    ...["01", "02", "03", "04"].map((d) => wageRow("w1", `2026-12-${d}`, "full_day", 1, 500_000)),
    wageRow("w1", "2026-12-05", "half_day", 0.5, 500_000),
    wageRow("w1", "2026-12-06", "full_day", 1, 500_000),
    wageRow("w2", "2026-12-01", "hourly", 8, 50_000),
  ];

  it("gives 2,250,000 for W1 from 01/12 to 05/12", () => {
    const s = summarizeWages(rows.filter((r) => r.workerId === "w1"), "2026-12-01", "2026-12-05");
    expect(s.byWorker[0]).toMatchObject({ workerId: "w1", records: 5, days: 4.5, total: 2_250_000 });
  });

  it("includes the days outside the first period when the period grows", () => {
    const s = summarizeWages(rows.filter((r) => r.workerId === "w1"), "2026-11-30", "2026-12-06");
    expect(s.byWorker[0].total).toBe(3_250_000);
  });

  it("gives a project total of 2,650,000 from 01/12 to 05/12", () => {
    const s = summarizeWages(rows, "2026-12-01", "2026-12-05");
    expect(s.projectTotal).toBe(2_650_000);
    expect(s.byWorker.find((t) => t.workerId === "w2")).toMatchObject({ hours: 8, days: 0, total: 400_000 });
  });

  it("keeps the history of an inactive worker (TC-F03-04 step 1)", () => {
    const w3 = [wageRow("w3", "2026-11-20", "full_day", 1, 400_000), wageRow("w3", "2026-11-21", "half_day", 0.5, 400_000)];
    expect(summarizeWages(w3, "2026-11-20", "2026-11-21").projectTotal).toBe(600_000);
  });

  it("returns zero for an empty period", () => {
    expect(summarizeWages(rows, "2027-01-01", "2027-01-31")).toEqual({ byWorker: [], projectTotal: 0 });
  });
});

describe("previewWage and rate changes (BR-11, TC-F03-03)", () => {
  it("uses the current rate for a new record", () => {
    expect(previewWage(draft("w2", "hours", "4"), { ...W2, agreedRate: 60_000 })).toBe(240_000); // step 5
  });

  it("keeps the captured rate for an existing record after a rate change", () => {
    const afterChange = { ...W2, agreedRate: 60_000 };
    expect(previewWage(draft("w2", "hours", "4"), afterChange, 50_000)).toBe(200_000); // step 4
    expect(previewWage(draft("w2", "hours", "5"), afterChange, 50_000)).toBe(250_000); // step 6
  });

  it("shows 0 for absent, nothing for an empty row or invalid hours, and nothing without a rate", () => {
    expect(previewWage(draft("w1", "absent"), W1)).toBe(0);
    expect(previewWage(draft("w1", ""), W1)).toBeNull();
    expect(previewWage(draft("w2", "hours", "25"), W2)).toBeNull();
    expect(previewWage(draft("w1", "full_day"), { ...W1, agreedRate: undefined })).toBeNull(); // crew view
  });
});

describe("parseHours (BR-09, TC-F03-06)", () => {
  it.each([["0.01", 0.01], ["24", 24], ["8", 8], ["7,5", 7.5], [" 6.25 ", 6.25]])("accepts %s", (raw, value) => {
    expect(parseHours(raw)).toEqual({ ok: true, value });
  });

  it.each(["-1", "0", "0.00", "24.01", "25", "abc", "", "1.234", "1e1"])("rejects %s", (raw) => {
    expect(parseHours(raw).ok).toBe(false);
  });

  it("tells the user to choose Absent for 0 hours (TD-04)", () => {
    const r = parseHours("0");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Absent/);
  });
});

describe("validateWorkerInput (FR-17, BR-05, TC-F03-01/02)", () => {
  const base = { fullName: "Võ Văn Sáu", phone: "0912345678", trade: "Carpenter", rateType: "daily" as const, agreedRate: "450,000" };

  it("accepts W5 and W6 from TC-F03-01", () => {
    expect(validateWorkerInput(base)).toEqual({
      ok: true,
      data: { fullName: "Võ Văn Sáu", phone: "0912345678", trade: "Carpenter", rateType: "daily", agreedRate: 450_000 },
    });
    const w6 = validateWorkerInput({ fullName: "Đặng Thị Bảy", phone: "", trade: "Painter", rateType: "hourly", agreedRate: "60000" });
    expect(w6).toMatchObject({ ok: true, data: { phone: null, rateType: "hourly", agreedRate: 60_000 } });
  });

  it.each([["0901234567", true], ["", true], ["0901 234 567", true], ["090123456", false], ["09012345678", false], ["1901234567", false], ["09012a4567", false]])(
    "phone %s accepted = %s",
    (phone, ok) => {
      const r = validateWorkerInput({ ...base, phone });
      expect(r.ok).toBe(ok);
      if (!r.ok) expect(r.errors.phone).toBeDefined();
    },
  );

  it.each([["1", true], ["0", false], ["-50,000", false], ["", false], ["12.5", false]])("rate %s accepted = %s", (agreedRate, ok) => {
    const r = validateWorkerInput({ ...base, agreedRate });
    expect(r.ok).toBe(ok);
    if (!r.ok) expect(r.errors.agreedRate).toBeDefined();
  });

  it("requires a name, a trade and a pay type, and names each field", () => {
    const r = validateWorkerInput({ fullName: " ", phone: "", trade: "", rateType: "", agreedRate: "1" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["fullName", "rateType", "trade"]);
  });

  it("enforces the database length limits", () => {
    const r = validateWorkerInput({ ...base, fullName: "x".repeat(101), trade: "y".repeat(51) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["fullName", "trade"]);
  });
});

describe("buildAttendanceEntries (FR-19, TC-F03-05/06)", () => {
  it("skips empty rows and builds the RPC payload", () => {
    const { entries, errors } = buildAttendanceEntries(
      [draft("w1", "full_day"), draft("w4", "half_day"), draft("w2", "")],
      SEED_D,
    );
    expect(errors).toEqual({});
    expect(entries).toEqual([
      { worker_id: "w1", status: "full_day" },
      { worker_id: "w4", status: "half_day" },
    ]);
  });

  it("records hourly workers in hours and absent workers as absent", () => {
    const { entries } = buildAttendanceEntries([draft("w2", "hours", "6"), draft("w1", "absent")], SEED_D);
    expect(entries).toEqual([
      { worker_id: "w2", status: "hourly", hours: 6 },
      { worker_id: "w1", status: "absent" },
    ]);
  });

  it("refuses a status that does not match the pay type", () => {
    const { entries, errors } = buildAttendanceEntries([draft("w1", "hours", "8"), draft("w2", "full_day")], SEED_D);
    expect(entries).toEqual([]);
    expect(Object.keys(errors).sort()).toEqual(["w1", "w2"]);
  });

  it("refuses invalid hours and deactivated workers (TC-F03-04)", () => {
    const { entries, errors } = buildAttendanceEntries([draft("w2", "hours", "24.01"), draft("w3", "full_day")], SEED_D);
    expect(entries).toEqual([]);
    expect(errors.w2).toMatch(/between/);
    expect(errors.w3).toMatch(/deactivated/);
  });
});

describe("pay type of saved records after a pay type change", () => {
  // W1 was daily when these records were saved; the owner then made W1 hourly.
  const W1_NOW_HOURLY: Worker = { ...W1, rateType: "hourly", agreedRate: 70_000 };
  const record = (status: AttendanceRecord["status"], snapshot?: AttendanceRecord["rateTypeSnapshot"]): AttendanceRecord => ({
    id: "a1",
    workerId: "w1",
    workDate: "2026-12-18",
    status,
    units: unitsFor(status, 8),
    capturedRate: 500_000,
    rateTypeSnapshot: snapshot,
  });

  it("uses the saved snapshot for owners, including absent records", () => {
    expect(recordedRateType(W1_NOW_HOURLY, record("full_day", "daily"))).toBe("daily");
    expect(recordedRateType(W1_NOW_HOURLY, record("absent", "daily"))).toBe("daily");
  });

  it("infers the type from the status for crew leaders, who cannot read the snapshot", () => {
    expect(recordedRateType(W1_NOW_HOURLY, record("half_day"))).toBe("daily");
    expect(recordedRateType(W1, record("hourly"))).toBe("hourly");
    expect(recordedRateType(W1_NOW_HOURLY, record("absent"))).toBe("hourly"); // absent fits both
  });

  it("uses the current type when there is no record", () => {
    expect(recordedRateType(W1_NOW_HOURLY)).toBe("hourly");
  });

  it("shows each row with the pay type of its saved record", () => {
    const day = workersForDate([W1_NOW_HOURLY, W2], [record("full_day", "daily")]);
    expect(day[0].rateType).toBe("daily");
    expect(day[1]).toBe(W2); // unchanged workers are kept as they are
  });

  it("flags only records saved with another pay type, so the rest of the day can be saved", () => {
    const w2Record: AttendanceRecord = { ...record("hourly", "hourly"), id: "a2", workerId: "w2" };
    const changed = payTypeChangedIds([W1_NOW_HOURLY, W2, W4], [record("full_day", "daily"), w2Record]);
    expect([...changed]).toEqual(["w1"]);
    expect(payTypeChangedIds([W1, W2], [record("full_day", "daily"), w2Record]).size).toBe(0);
    // Absent fits both pay types, so a crew leader's absent record is not flagged.
    expect(payTypeChangedIds([W1_NOW_HOURLY], [record("absent")]).size).toBe(0);
    // The other workers still produce entries.
    const { entries, errors } = buildAttendanceEntries([draft("w2", "hours", "8"), draft("w4", "full_day")], SEED_D);
    expect(errors).toEqual({});
    expect(entries).toHaveLength(2);
  });

  it("previews a locked record at its captured daily rate", () => {
    const [w] = workersForDate([W1_NOW_HOURLY], [record("full_day", "daily")]);
    expect(previewWage(draft("w1", "full_day"), w, 500_000)).toBe(500_000);
  });
});

describe("dates and display", () => {
  it("blocks only dates after today (TC-F03-08)", () => {
    expect(isFutureDate("2026-12-20", "2026-12-19")).toBe(true);
    expect(isFutureDate("2026-12-19", "2026-12-19")).toBe(false);
    expect(isFutureDate("2026-12-18", "2026-12-19")).toBe(false);
  });

  it("formats rates as on the worker list (TC-F03-01)", () => {
    expect(formatRate(450_000, "daily")).toBe("450,000 VND/day");
    expect(formatRate(60_000, "hourly")).toBe("60,000 VND/hour");
    expect(formatRate(undefined, "hourly")).toBe("Paid per hour");
  });
});
