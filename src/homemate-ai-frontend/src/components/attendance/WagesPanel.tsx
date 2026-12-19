import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";
import { loadWages } from "../../services/attendanceRepository";
import { WageRow, Worker } from "../../types/attendance";
import { formatVnd } from "../../utils/currency";
import { getTodayHoChiMinhIso, parseFlexibleDateToIso } from "../../utils/dates";
import { summarizeWages } from "../../utils/wages";

interface Props {
  projectId: string;
  workers: Worker[]; // all workers, active and inactive (history is kept, FR-18)
  refreshKey: number; // bumps when attendance is saved elsewhere
}

// FR-20 / AC-07: estimated wages per worker and for the project in a period
// (owner only). Amounts come from v_attendance_wages, which uses the rate
// captured on each record (BR-11).
export function WagesPanel({ projectId, workers, refreshKey }: Props) {
  const today = getTodayHoChiMinhIso();
  const [fromText, setFromText] = useState(`${today.slice(0, 8)}01`);
  const [toText, setToText] = useState(today);
  const [period, setPeriod] = useState({ from: `${today.slice(0, 8)}01`, to: today });
  const [rows, setRows] = useState<WageRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await loadWages(projectId, period.from, period.to);
    setLoading(false);
    if (!res.ok) setError(res.error ?? "Could not load the wage summary.");
    else setRows(res.data ?? []);
  }, [projectId, period]);

  useEffect(() => {
    reload();
  }, [reload, refreshKey]);

  const apply = () => {
    const from = parseFlexibleDateToIso(fromText);
    const to = parseFlexibleDateToIso(toText);
    if (!from || !to) {
      setError("Enter valid dates (YYYY-MM-DD or DD/MM/YYYY).");
      return;
    }
    if (to < from) {
      setError("The end date cannot be before the start date.");
      return;
    }
    setPeriod({ from, to });
  };

  const summary = useMemo(() => summarizeWages(rows, period.from, period.to), [rows, period]);
  const workerById = new Map(workers.map((w) => [w.id, w]));
  const sorted = [...summary.byWorker].sort((a, b) =>
    (workerById.get(a.workerId)?.fullName ?? "").localeCompare(workerById.get(b.workerId)?.fullName ?? "")
  );

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-end gap-2">
        <View>
          <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">From</Text>
          <TextInput
            value={fromText}
            onChangeText={setFromText}
            placeholder="YYYY-MM-DD"
            className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy w-[130px]"
          />
        </View>
        <View>
          <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">To</Text>
          <TextInput
            value={toText}
            onChangeText={setToText}
            placeholder="YYYY-MM-DD"
            className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy w-[130px]"
          />
        </View>
        <Pressable onPress={apply} className="px-4 py-2.5 rounded-xl bg-brand-blue">
          <Text className="text-xs font-bold text-white">Show</Text>
        </Pressable>
      </View>
      {error ? <Text className="text-xs font-semibold text-red-600">{error}</Text> : null}

      <View className="p-4 rounded-xl bg-blue-50/70 border border-blue-200">
        <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-blue">
          Project total {period.from} → {period.to}
        </Text>
        <Text className="text-lg font-bold text-brand-navy mt-0.5">{formatVnd(summary.projectTotal)}</Text>
      </View>

      {loading ? <ActivityIndicator /> : null}
      {!loading && sorted.length === 0
        ? <Text className="text-xs text-brand-textMuted">No attendance recorded in this period.</Text>
        : null}

      {!loading &&
        sorted.map((t) => {
          const w = workerById.get(t.workerId);
          const units = [t.days ? `${t.days} day${t.days === 1 ? "" : "s"}` : "", t.hours ? `${t.hours} h` : ""]
            .filter(Boolean)
            .join(" + ");
          return (
            <View key={t.workerId} className="p-3.5 rounded-xl border border-brand-border bg-white flex-row items-center justify-between gap-2">
              <View className="flex-1">
                <Text className="text-sm font-bold text-brand-navy">
                  {w?.fullName ?? "Unknown worker"}
                  {w && !w.isActive ? <Text className="text-xs font-normal text-brand-textMuted"> (inactive)</Text> : null}
                </Text>
                <Text className="text-xs text-brand-textMuted">
                  {w?.trade ?? ""} · {t.records} record{t.records === 1 ? "" : "s"}
                  {units ? ` · ${units}` : ""}
                </Text>
              </View>
              <Text className="text-sm font-bold text-brand-navy">{formatVnd(t.total)}</Text>
            </View>
          );
        })}
    </View>
  );
}
