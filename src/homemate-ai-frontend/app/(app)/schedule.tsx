import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AiStageDraftModal } from "../../src/components/schedule/AiStageDraftModal";
import { StageCard } from "../../src/components/schedule/StageCard";
import { StageFormModal } from "../../src/components/schedule/StageFormModal";
import { StageProgressModal } from "../../src/components/schedule/StageProgressModal";
import { useAppStore } from "../../src/store/useAppStore";
import { StageStatus, StageSummary } from "../../src/types/domain";

type StatusFilter = "all" | StageStatus;

export default function ScheduleScreen() {
  const {
    currentProject,
    visibleScheduleStages,
    access,
    deleteStage,
    moveStage,
  } = useAppStore();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [bannerMsg, setBannerMsg] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  const [aiDraftOpen, setAiDraftOpen] = useState(false);
  const [stageFormOpen, setStageFormOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<StageSummary | null>(null);
  const [progressStage, setProgressStage] = useState<StageSummary | null>(null);

  const canManage = access.canManageStagesAndMembers;
  const canViewSchedule = access.isOwner || access.canUpdateAssignedStages;

  const filteredStages = useMemo(() => {
    if (statusFilter === "all") return visibleScheduleStages;
    return visibleScheduleStages.filter((s) => s.status === statusFilter);
  }, [visibleScheduleStages, statusFilter]);

  const counts = useMemo(() => {
    const total = visibleScheduleStages.length;
    const completed = visibleScheduleStages.filter(
      (s) => s.status === "completed"
    ).length;
    const inProgress = visibleScheduleStages.filter(
      (s) => s.status === "in_progress"
    ).length;
    const notStarted = visibleScheduleStages.filter(
      (s) => s.status === "not_started"
    ).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, notStarted, pct };
  }, [visibleScheduleStages]);

  // TC-F02-12 step 6: Crew leader without stage permission sees no stages
  if (!canViewSchedule) {
    return (
      <View className="bg-white p-6 rounded-2xl border border-brand-border items-center">
        <Ionicons name="lock-closed-outline" size={28} color="#64748B" />
        <Text className="text-base font-bold text-brand-navy mt-2 text-center">
          No Access to Construction Schedule
        </Text>
        <Text className="text-xs text-brand-textMuted mt-1 text-center max-w-[320px]">
          You do not have permission to view or update construction stages on
          this project.
        </Text>
      </View>
    );
  }

  const handleMove = async (stageId: string, direction: "up" | "down") => {
    setBannerMsg(null);
    const res = await moveStage(stageId, direction);
    if (!res.ok && res.error) {
      setBannerMsg({ type: "error", text: res.error });
    }
  };

  const handleDelete = async (stageId: string) => {
    setBannerMsg(null);
    const res = await deleteStage(stageId);
    if (!res.ok) {
      setBannerMsg({
        type: "error",
        text: res.error ?? "Failed to delete stage.",
      });
      return;
    }
    if (res.info) {
      setBannerMsg({ type: "info", text: res.info });
    }
  };

  return (
    <View className="gap-4">
      {/* Header & Actions */}
      <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border gap-4">
        <View className="flex-col md:flex-row md:items-center justify-between gap-3">
          <View className="flex-1">
            <Text className="text-xl font-bold text-brand-navy">
              Construction Schedule
            </Text>
            <Text className="text-xs text-brand-textMuted mt-1">
              {currentProject?.name} {"·"}{" "}
              {canManage
                ? "Manage construction phases, AI drafts, and timeline"
                : "Crew Leader View · Assigned Stages Only"}
            </Text>
          </View>

          {/* Owner-only structure controls (TC-F02-12 step 1: hidden for Crew Leader) */}
          {canManage && (
            <View className="flex-row flex-wrap items-center gap-2">
              <Pressable
                onPress={() => {
                  setBannerMsg(null);
                  setAiDraftOpen(true);
                }}
                className="flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-brand-blueLight border border-blue-200"
              >
                <Ionicons name="sparkles-outline" size={15} color="#1E64FF" />
                <Text className="text-xs font-bold text-brand-blue">
                  AI Stage Plan
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setBannerMsg(null);
                  setEditingStage(null);
                  setStageFormOpen(true);
                }}
                className="flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-brand-blue"
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text className="text-xs font-bold text-white">
                  Add New Stage
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* KPI Summary Strip */}
        <View className="flex-row flex-wrap gap-2.5">
          <View className="flex-1 min-w-[130px] bg-slate-50 border border-slate-200/80 rounded-xl p-3">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              {canManage ? "TOTAL STAGES" : "ASSIGNED STAGES"}
            </Text>
            <Text className="text-lg font-bold text-brand-navy mt-0.5">
              {counts.total}
            </Text>
          </View>

          <View className="flex-1 min-w-[130px] bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              COMPLETED
            </Text>
            <Text className="text-lg font-bold text-emerald-900 mt-0.5">
              {counts.completed} ({counts.pct}%)
            </Text>
          </View>

          <View className="flex-1 min-w-[130px] bg-blue-50/70 border border-blue-200 rounded-xl p-3">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-blue">
              IN PROGRESS
            </Text>
            <Text className="text-lg font-bold text-brand-navy mt-0.5">
              {counts.inProgress}
            </Text>
          </View>

          <View className="flex-1 min-w-[130px] bg-slate-50 border border-slate-200/80 rounded-xl p-3">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              NOT STARTED
            </Text>
            <Text className="text-lg font-bold text-brand-navy mt-0.5">
              {counts.notStarted}
            </Text>
          </View>
        </View>

        {/* Filter Chips */}
        {visibleScheduleStages.length > 0 && (
          <View className="flex-row flex-wrap gap-1.5 pt-1">
            {(
              [
                { key: "all", label: `All (${counts.total})` },
                { key: "not_started", label: `Not Started (${counts.notStarted})` },
                { key: "in_progress", label: `In Progress (${counts.inProgress})` },
                { key: "completed", label: `Completed (${counts.completed})` },
              ] as { key: StatusFilter; label: string }[]
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setStatusFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg border ${
                    active
                      ? "bg-brand-blueLight border-brand-blue"
                      : "bg-white border-brand-border"
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? "text-brand-blue" : "text-brand-textSecondary"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Feedback Banner */}
      {bannerMsg && (
        <View
          className={`p-3.5 rounded-xl border ${
            bannerMsg.type === "error"
              ? "bg-red-50 border-red-200"
              : "bg-emerald-50 border-emerald-200"
          }`}
        >
          <Text
            className={`text-xs font-semibold ${
              bannerMsg.type === "error" ? "text-red-700" : "text-emerald-800"
            }`}
          >
            {bannerMsg.text}
          </Text>
        </View>
      )}

      {/* Stage List or Empty State */}
      {filteredStages.length === 0 ? (
        <View className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 items-center">
          <View className="w-12 h-12 rounded-2xl bg-brand-blueLight items-center justify-center mb-3">
            <Ionicons name="calendar-outline" size={24} color="#1E64FF" />
          </View>
          <Text className="text-base font-bold text-brand-navy text-center">
            {visibleScheduleStages.length === 0
              ? canManage
                ? "No Construction Stages Yet"
                : "No Stages Assigned Yet"
              : "No Stages Match This Filter"}
          </Text>
          <Text className="text-xs text-brand-textMuted text-center max-w-[340px] mt-1 mb-4">
            {visibleScheduleStages.length === 0
              ? canManage
                ? "Generate an editable AI stage plan draft or add construction stages manually."
                : "Ask the Household Owner to assign one or more construction stages to you."
              : "Select 'All' to view all stages."}
          </Text>

          {visibleScheduleStages.length === 0 && canManage && (
            <View className="flex-row flex-wrap justify-center gap-2">
              <Pressable
                onPress={() => setAiDraftOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-brand-blueLight border border-blue-200"
              >
                <Text className="text-xs font-bold text-brand-blue">
                  + AI Stage Plan
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setEditingStage(null);
                  setStageFormOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-brand-blue"
              >
                <Text className="text-xs font-bold text-white">
                  + Add New Stage
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : (
        <View className="gap-3">
          {filteredStages.map((stage, idx) => (
            <StageCard
              key={stage.id}
              stage={stage}
              isFirst={idx === 0}
              isLast={idx === filteredStages.length - 1}
              canManage={canManage}
              canReorder={canManage && statusFilter === "all"}
              canUpdateProgress={canManage || access.canUpdateAssignedStages}
              onMoveUp={() => handleMove(stage.id, "up")}
              onMoveDown={() => handleMove(stage.id, "down")}
              onEdit={() => {
                setEditingStage(stage);
                setStageFormOpen(true);
              }}
              onDelete={() => handleDelete(stage.id)}
              onOpenProgress={() => setProgressStage(stage)}
            />
          ))}
        </View>
      )}

      {/* Owner-only Modals */}
      {canManage && (
        <>
          <AiStageDraftModal
            visible={aiDraftOpen}
            onClose={() => setAiDraftOpen(false)}
          />
          <StageFormModal
            visible={stageFormOpen}
            editingStage={editingStage}
            onClose={() => {
              setEditingStage(null);
              setStageFormOpen(false);
            }}
          />
        </>
      )}

      {/* Progress & Status Modal (Owner & Assigned Crew Leader) */}
      <StageProgressModal
        visible={progressStage !== null}
        stage={progressStage}
        onClose={() => setProgressStage(null)}
      />
    </View>
  );
}