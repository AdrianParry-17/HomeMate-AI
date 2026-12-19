import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { DailyAttendancePanel } from "../../src/components/attendance/DailyAttendancePanel";
import { WagesPanel } from "../../src/components/attendance/WagesPanel";
import { WorkersPanel } from "../../src/components/attendance/WorkersPanel";
import { listWorkers } from "../../src/services/attendanceRepository";
import { useAppStore } from "../../src/store/useAppStore";
import { Worker } from "../../src/types/attendance";

type Tab = "attendance" | "workers" | "wages";

// SCR-05 Worker Attendance (F03: UC-08, UC-09, FR-17..FR-20).
// Owner: workers, daily attendance and wages. Crew leader with the attendance
// permission: daily attendance only, without rates, wages or phone numbers (AC-08).
export default function AttendanceScreen() {
  const { currentProject, access } = useAppStore();
  const isOwner = access.isOwner;
  const [tab, setTab] = useState<Tab>("attendance");
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: "info" | "error"; text: string } | null>(null);
  const [wageRefresh, setWageRefresh] = useState(0);

  const projectId = currentProject?.id;

  const reloadWorkers = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setLoadError(null);
    const res = await listWorkers(projectId, isOwner);
    setLoading(false);
    if (!res.ok) setLoadError(res.error ?? "Could not load the workers.");
    else setWorkers(res.data ?? []);
  }, [projectId, isOwner]);

  useEffect(() => {
    setBanner(null);
    setTab("attendance");
    reloadWorkers();
  }, [reloadWorkers]);

  if (!currentProject || !access.canRecordAttendance) {
    return (
      <View className="bg-white p-6 rounded-2xl border border-brand-border items-center">
        <Ionicons name="lock-closed-outline" size={28} color="#64748B" />
        <Text className="text-base font-bold text-brand-navy mt-2 text-center">Worker Attendance Restricted</Text>
        <Text className="text-xs text-brand-textMuted mt-1 text-center max-w-[340px]">
          Only the Household Owner and crew leaders with the attendance permission can open this screen.
        </Text>
      </View>
    );
  }

  const show = (text: string, isError = false) => setBanner({ type: isError ? "error" : "info", text });

  const tabs: { key: Tab; label: string; icon: React.ComponentProps<typeof Ionicons>["name"] }[] = isOwner
    ? [
      { key: "attendance", label: "Daily attendance", icon: "calendar-outline" },
      { key: "workers", label: "Workers", icon: "people-outline" },
      { key: "wages", label: "Wages", icon: "cash-outline" },
    ]
    : [{ key: "attendance", label: "Daily attendance", icon: "calendar-outline" }];

  return (
    <View className="gap-4">
      <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border gap-4">
        <View>
          <Text className="text-xl font-bold text-brand-navy">Worker Attendance</Text>
          <Text className="text-xs text-brand-textMuted mt-1">
            {currentProject.name} ·{" "}
            {isOwner ? "Workers, daily attendance and estimated wages" : "Record daily attendance for the crew"}
          </Text>
        </View>

        {tabs.length > 1
          ? (
            <View className="flex-row flex-wrap gap-2">
              {tabs.map((t) => (
                <Pressable
                  key={t.key}
                  onPress={() => {
                    setBanner(null);
                    setTab(t.key);
                  }}
                  className={`flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl border ${
                    tab === t.key ? "bg-brand-blueLight border-brand-blue" : "bg-white border-brand-border"
                  }`}
                >
                  <Ionicons name={t.icon} size={15} color={tab === t.key ? "#1E64FF" : "#0F172A"} />
                  <Text className={`text-xs font-bold ${tab === t.key ? "text-brand-blue" : "text-brand-navy"}`}>
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )
          : null}

        {banner
          ? (
            <View
              className={`p-3 rounded-xl border flex-row items-start gap-2 ${
                banner.type === "error" ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200"
              }`}
            >
              <Ionicons
                name={banner.type === "error" ? "alert-circle" : "checkmark-circle"}
                size={16}
                color={banner.type === "error" ? "#B91C1C" : "#047857"}
              />
              <Text
                className={`text-xs font-semibold flex-1 ${banner.type === "error" ? "text-red-700" : "text-emerald-800"}`}
              >
                {banner.text}
              </Text>
            </View>
          )
          : null}
        {loadError ? <Text className="text-xs font-semibold text-red-600">{loadError}</Text> : null}
      </View>

      <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border">
        {loading && workers.length === 0 ? <ActivityIndicator /> : null}

        {tab === "attendance"
          ? (
            <DailyAttendancePanel
              projectId={currentProject.id}
              workers={workers}
              isOwner={isOwner}
              onSaved={(msg, isError) => {
                show(msg, isError);
                if (!isError) setWageRefresh((n) => n + 1);
              }}
            />
          )
          : null}

        {tab === "workers" && isOwner
          ? (
            <WorkersPanel
              projectId={currentProject.id}
              workers={workers}
              onChanged={(msg, isError) => {
                show(msg, isError);
                if (!isError) reloadWorkers();
              }}
            />
          )
          : null}

        {tab === "wages" && isOwner
          ? <WagesPanel projectId={currentProject.id} workers={workers} refreshKey={wageRefresh} />
          : null}
      </View>
    </View>
  );
}
