import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { loadDay, saveDay } from "../../services/attendanceRepository";
import { AttendanceDraft, AttendanceRecord, Worker } from "../../types/attendance";
import { formatVnd } from "../../utils/currency";
import { addDaysIso, getTodayHoChiMinhIso, parseFlexibleDateToIso } from "../../utils/dates";
import {
  buildAttendanceEntries,
  formatRate,
  isFutureDate,
  payTypeChangedIds,
  previewWage,
  workersForDate,
} from "../../utils/wages";

interface Props {
  projectId: string;
  workers: Worker[]; // owner: all workers; crew: active workers from worker_roster
  isOwner: boolean; // owners see rates and the wage preview; crew leaders do not (AC-08)
  onSaved: (message: string, isError?: boolean) => void;
}

function draftFromRecord(workerId: string, r?: AttendanceRecord): AttendanceDraft {
  if (!r) return { workerId, choice: "", hoursText: "" };
  if (r.status === "hourly") return { workerId, choice: "hours", hoursText: String(r.units) };
  return { workerId, choice: r.status, hoursText: "" };
}

function statusLabel(r: AttendanceRecord): string {
  if (r.status === "hourly") return `${r.units} h`;
  if (r.status === "full_day") return "Full day";
  if (r.status === "half_day") return "Half day";
  return "Absent";
}

// UC-09 / FR-19: record or correct attendance for one date (today or earlier).
export function DailyAttendancePanel({ projectId, workers, isOwner, onSaved }: Props) {
  const today = getTodayHoChiMinhIso();
  const [date, setDate] = useState(today);
  const [dateText, setDateText] = useState(today);
  const [dateError, setDateError] = useState<string | null>(null);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [drafts, setDrafts] = useState<Record<string, AttendanceDraft>>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The date whose records the form currently holds; saving is allowed only
  // when it is the selected date (no saving while a date loads or after a
  // failed load, so one day's choices are never saved on another day).
  const [loadedDate, setLoadedDate] = useState<string | null>(null);
  const requestRef = useRef(0);

  // Existing records keep the pay type they were saved with. Records whose pay
  // type differs from the worker's current one cannot be changed (see
  // payTypeChangedIds) and are shown read-only.
  const dayWorkers = useMemo(() => workersForDate(workers, records), [workers, records]);
  const lockedIds = useMemo(() => payTypeChangedIds(workers, records), [workers, records]);
  const activeWorkers = useMemo(() => dayWorkers.filter((w) => w.isActive), [dayWorkers]);
  const workerById = useMemo(() => new Map(workers.map((w) => [w.id, w])), [workers]);
  const recordByWorker = useMemo(() => new Map(records.map((r) => [r.workerId, r])), [records]);

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setLoadError(null);
    setLoadedDate(null);
    setRecords([]);
    setDrafts({});
    setRowErrors({});
    const res = await loadDay(projectId, date, isOwner);
    if (request !== requestRef.current) return; // a newer load replaced this one
    setLoading(false);
    if (!res.ok) {
      setLoadError(res.error ?? "Could not load the attendance.");
      return;
    }
    const recs = res.data ?? [];
    setRecords(recs);
    const next: Record<string, AttendanceDraft> = {};
    for (const w of workers) next[w.id] = draftFromRecord(w.id, recs.find((r) => r.workerId === w.id));
    setDrafts(next);
    setLoadedDate(date);
  }, [projectId, date, isOwner, workers]);

  const ready = loadedDate === date && !loading && !loadError;

  useEffect(() => {
    reload();
  }, [reload]);

  // The date can only move to today or earlier (TC-F03-08).
  const goTo = (iso: string) => {
    if (iso === date) {
      setDateText(date); // same day (e.g. blur after Enter): keep any message shown
      return;
    }
    if (isFutureDate(iso, today)) {
      setDateError("Attendance cannot be recorded for a future date.");
      setDateText(date); // keep showing the date the list is for
      return;
    }
    setDateError(null);
    setDate(iso);
    setDateText(iso);
  };

  const applyDateText = () => {
    const iso = parseFlexibleDateToIso(dateText);
    if (!iso) {
      setDateError("Enter a valid date (YYYY-MM-DD or DD/MM/YYYY).");
      return;
    }
    goTo(iso);
  };

  const setDraft = (workerId: string, patch: Partial<AttendanceDraft>) => {
    setDrafts((d) => ({ ...d, [workerId]: { ...(d[workerId] ?? draftFromRecord(workerId)), ...patch } }));
    setRowErrors((e) => ({ ...e, [workerId]: "" }));
  };

  const markAllFullDay = () => {
    setDrafts((d) => {
      const next = { ...d };
      for (const w of activeWorkers) {
        if (w.rateType === "daily" && !lockedIds.has(w.id)) next[w.id] = { workerId: w.id, choice: "full_day", hoursText: "" };
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!ready || saving) return;
    if (isFutureDate(date, today)) {
      setDateError("Attendance cannot be recorded for a future date.");
      return;
    }
    const list = activeWorkers.filter((w) => !lockedIds.has(w.id)).map((w) => drafts[w.id] ?? draftFromRecord(w.id));
    const { entries, errors } = buildAttendanceEntries(list, dayWorkers);
    setRowErrors(errors);
    if (Object.keys(errors).length > 0) {
      onSaved("Fix the highlighted rows. Nothing was saved.", true);
      return;
    }
    if (entries.length === 0) {
      onSaved("Choose a status for at least one worker before saving.", true);
      return;
    }
    setSaving(true);
    const res = await saveDay(projectId, date, entries);
    setSaving(false);
    if (!res.ok) {
      onSaved(res.error ?? "Could not save the attendance.", true);
      return;
    }
    onSaved(`Saved attendance for ${entries.length} worker${entries.length === 1 ? "" : "s"} on ${date}.`);
    reload();
  };

  const previewTotal = isOwner
    ? activeWorkers.reduce((sum, w) => {
      const d = drafts[w.id];
      const p = d ? previewWage(d, w, recordByWorker.get(w.id)?.capturedRate) : null;
      return sum + (p ?? 0);
    }, 0)
    : 0;

  // Records of this date for workers who are no longer active (read-only).
  const inactiveRecords = records.filter((r) => !workerById.get(r.workerId)?.isActive);

  const choiceButton = (w: Worker, value: AttendanceDraft["choice"], label: string) => {
    const selected = drafts[w.id]?.choice === value;
    return (
      <Pressable
        key={value}
        onPress={() => setDraft(w.id, { choice: selected ? "" : value })}
        className={`px-3 py-2 rounded-lg border ${selected ? "bg-brand-blueLight border-brand-blue" : "bg-white border-brand-border"}`}
      >
        <Text className={`text-xs font-bold ${selected ? "text-brand-blue" : "text-brand-navy"}`}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <View className="gap-3">
      {/* Date selector */}
      <View className="flex-row flex-wrap items-center gap-2">
        {/* The date stays fixed while a save is running. */}
        <Pressable
          onPress={() => goTo(addDaysIso(date, -1))}
          disabled={saving}
          className="px-3 py-2.5 rounded-xl border border-brand-border bg-white"
        >
          <Ionicons name="chevron-back" size={14} color={saving ? "#CBD5E1" : "#0F172A"} />
        </Pressable>
        <TextInput
          value={dateText}
          onChangeText={setDateText}
          onBlur={applyDateText}
          onSubmitEditing={applyDateText}
          editable={!saving}
          placeholder="YYYY-MM-DD"
          className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy w-[130px]"
        />
        <Pressable
          onPress={() => goTo(addDaysIso(date, 1))}
          disabled={date >= today || saving}
          className={`px-3 py-2.5 rounded-xl border border-brand-border ${date >= today ? "bg-slate-100" : "bg-white"}`}
        >
          <Ionicons name="chevron-forward" size={14} color={date >= today || saving ? "#CBD5E1" : "#0F172A"} />
        </Pressable>
        {date !== today
          ? (
            <Pressable
              onPress={() => goTo(today)}
              disabled={saving}
              className="px-3 py-2.5 rounded-xl border border-brand-border bg-white"
            >
              <Text className="text-xs font-bold text-brand-navy">Today</Text>
            </Pressable>
          )
          : null}
        <View className="flex-1" />
        <Pressable
          onPress={markAllFullDay}
          disabled={!ready}
          className={`px-3.5 py-2.5 rounded-xl border border-brand-border ${ready ? "bg-white" : "bg-slate-100"}`}
        >
          <Text className="text-xs font-bold text-brand-navy">Mark all full day</Text>
        </Pressable>
      </View>
      {dateError ? <Text className="text-xs font-semibold text-red-600">{dateError}</Text> : null}
      {loadError ? <Text className="text-xs font-semibold text-red-600">{loadError}</Text> : null}

      {loading ? <ActivityIndicator /> : null}

      {ready && activeWorkers.length === 0
        ? (
          <View className="p-6 rounded-xl border border-dashed border-brand-border items-center">
            <Text className="text-xs text-brand-textMuted text-center">
              {isOwner ? "No active workers. Add workers in the Workers tab first." : "No active workers in this project yet."}
            </Text>
          </View>
        )
        : null}

      {ready &&
        activeWorkers.map((w) => {
          const d = drafts[w.id];
          const saved = recordByWorker.get(w.id);
          const wage = isOwner && d ? previewWage(d, w, saved?.capturedRate) : null;
          // The owner changed this worker's pay type after the record was saved.
          const currentType = workerById.get(w.id)?.rateType ?? w.rateType;
          const locked = lockedIds.has(w.id);
          return (
            <View key={w.id} className="p-3.5 rounded-xl border border-brand-border bg-white gap-2">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1">
                  <Text className="text-sm font-bold text-brand-navy">{w.fullName}</Text>
                  <Text className="text-xs text-brand-textMuted">
                    {w.trade} · {isOwner
                      ? formatRate(saved?.capturedRate ?? w.agreedRate, w.rateType)
                      : w.rateType === "daily"
                      ? "Per day"
                      : "Per hour"}
                    {saved ? " · saved" : ""}
                  </Text>
                </View>
                {isOwner && wage !== null
                  ? <Text className="text-xs font-bold text-brand-navy">{formatVnd(wage)}</Text>
                  : null}
              </View>
              {locked && saved
                ? (
                  <View className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 gap-0.5">
                    <Text className="text-xs font-bold text-brand-navy">Saved: {statusLabel(saved)}</Text>
                    <Text className="text-[11px] text-amber-800">
                      Saved with {w.rateType} pay before this worker was changed to {currentType} pay, so it cannot be
                      changed here.{isOwner ? ` To change this day, switch the worker back to ${w.rateType} pay first.` : ""}
                    </Text>
                  </View>
                )
                : (
              <View className="flex-row flex-wrap items-center gap-2">
                {w.rateType === "daily"
                  ? [choiceButton(w, "full_day", "Full day"), choiceButton(w, "half_day", "Half day")]
                  : (
                    <View className="flex-row items-center gap-2">
                      <TextInput
                        value={d?.choice === "hours" ? d.hoursText : ""}
                        onChangeText={(v) => setDraft(w.id, { choice: v.trim() ? "hours" : "", hoursText: v })}
                        placeholder="Hours"
                        keyboardType="decimal-pad"
                        className={`px-3 py-2 rounded-lg border bg-slate-50 text-sm text-brand-navy w-[90px] ${
                          rowErrors[w.id] ? "border-red-400" : "border-brand-border"
                        }`}
                      />
                      <Text className="text-xs text-brand-textMuted">h (0.01–24)</Text>
                    </View>
                  )}
                {choiceButton(w, "absent", "Absent")}
              </View>
                )}
              {rowErrors[w.id] ? <Text className="text-[11px] font-semibold text-red-600">{rowErrors[w.id]}</Text> : null}
            </View>
          );
        })}

      {ready && inactiveRecords.length
        ? (
          <View className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <Text className="text-xs text-brand-textMuted">
              {inactiveRecords.length} record(s) on this date belong to deactivated workers and cannot be changed.
            </Text>
          </View>
        )
        : null}

      {ready && activeWorkers.length
        ? (
          <View className="flex-row items-center justify-between pt-1">
            <Text className="text-xs text-brand-textMuted">
              {isOwner ? `Wage preview for ${date}: ` : "Workers left empty are not saved."}
              {isOwner ? <Text className="font-bold text-brand-navy">{formatVnd(previewTotal)}</Text> : null}
            </Text>
            <Pressable
              onPress={handleSave}
              disabled={saving || !ready}
              className={`px-4 py-2.5 rounded-xl ${saving || !ready ? "bg-slate-300" : "bg-brand-blue"}`}
            >
              <Text className="text-xs font-bold text-white">{saving ? "Saving…" : "Save attendance"}</Text>
            </Pressable>
          </View>
        )
        : null}
    </View>
  );
}
