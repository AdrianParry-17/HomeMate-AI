import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { StageSummary } from "../../types/domain";
import { formatStageStatusLabel } from "../../utils/stageRules";

interface Props {
  stage: StageSummary;
  isFirst: boolean;
  isLast: boolean;
  canManage: boolean;
  canReorder: boolean;
  canUpdateProgress: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenProgress: () => void;
}

export function StageCard({
  stage,
  isFirst,
  isLast,
  canManage,
  canReorder,
  canUpdateProgress,
  onMoveUp,
  onMoveDown,
  onEdit,
  onDelete,
  onOpenProgress,
}: Props) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const statusBadgeStyle =
    stage.status === "completed"
      ? "bg-emerald-50 border-emerald-200"
      : stage.status === "in_progress"
      ? "bg-blue-50 border-blue-200"
      : "bg-slate-100 border-slate-200";

  const statusTextStyle =
    stage.status === "completed"
      ? "text-emerald-800"
      : stage.status === "in_progress"
      ? "text-brand-blue"
      : "text-brand-textSecondary";

  return (
    <View className="bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-3">
      {/* Header Row */}
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-row items-start gap-2.5 flex-1 min-w-0">
          <View className="w-7 h-7 rounded-lg bg-brand-blueLight items-center justify-center shrink-0 mt-0.5">
            <Text className="text-xs font-bold text-brand-blue">
              {stage.sequenceOrder}
            </Text>
          </View>

          <View className="flex-1 min-w-0">
            <Text className="text-sm sm:text-base font-bold text-brand-navy">
              {stage.name}
            </Text>
          </View>
        </View>

        <View
          className={`px-2.5 py-1 rounded-lg border shrink-0 ${statusBadgeStyle}`}
        >
          <Text className={`text-[11px] font-bold ${statusTextStyle}`}>
            {formatStageStatusLabel(stage.status)}
          </Text>
        </View>
      </View>

      {/* Dates Grid */}
      <View className="flex-col sm:flex-row gap-2 sm:gap-4 bg-slate-50 rounded-xl p-3 border border-slate-200/70">
        <View className="flex-1">
          <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
            PLANNED DATES
          </Text>
          <Text className="text-xs font-medium text-brand-navy mt-0.5">
            {stage.plannedStartDate || "—"} {"→"}{" "}
            {stage.plannedEndDate || "—"}
          </Text>
        </View>

        <View className="flex-1">
          <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
            ACTUAL DATES
          </Text>
          <Text className="text-xs font-medium text-brand-navy mt-0.5">
            {stage.actualStartDate || "—"} {"→"}{" "}
            {stage.actualEndDate || "—"}
          </Text>
        </View>
      </View>

      {/* Progress Note */}
      {stage.progressNote ? (
        <View className="bg-blue-50/50 border border-blue-100 rounded-xl px-3 py-2">
          <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted mb-0.5">
            PROGRESS NOTE
          </Text>
          <Text className="text-xs text-brand-textSecondary leading-relaxed">
            {stage.progressNote}
          </Text>
        </View>
      ) : null}

      {/* Actions */}
      {(canManage || canUpdateProgress) && (
        <View className="pt-2 border-t border-slate-100 gap-2">
          {confirmingDelete && canManage ? (
            <View className="flex-row flex-wrap items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl p-2.5">
              <Text className="text-xs font-semibold text-red-800">
                Delete "{stage.name}"?
              </Text>
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => setConfirmingDelete(false)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-brand-border"
                >
                  <Text className="text-xs font-bold text-brand-textSecondary">
                    Cancel
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setConfirmingDelete(false);
                    onDelete();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600"
                >
                  <Text className="text-xs font-bold text-white">
                    Confirm Delete
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <View className="flex-row flex-wrap items-center gap-1.5">
                {canUpdateProgress && (
                  <Pressable
                    onPress={onOpenProgress}
                    className="flex-row items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-blueLight border border-blue-200"
                  >
                    <Ionicons
                      name="checkmark-done-outline"
                      size={14}
                      color="#1E64FF"
                    />
                    <Text className="text-xs font-bold text-brand-blue">
                      Update Progress
                    </Text>
                  </Pressable>
                )}

                {canManage && (
                  <Pressable
                    onPress={onEdit}
                    className="flex-row items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 border border-brand-border"
                  >
                    <Ionicons
                      name="create-outline"
                      size={14}
                      color="#0F172A"
                    />
                    <Text className="text-xs font-bold text-brand-navy">
                      Edit
                    </Text>
                  </Pressable>
                )}
              </View>

              {canManage && (
                <View className="flex-row items-center gap-1.5">
                  {canReorder && (
                    <>
                      <Pressable
                        onPress={onMoveUp}
                        disabled={isFirst}
                        accessibilityLabel={`Move ${stage.name} up`}
                        className={`p-2 rounded-lg border ${
                          isFirst
                            ? "bg-slate-50 border-slate-200 opacity-40"
                            : "bg-white border-brand-border"
                        }`}
                      >
                        <Ionicons
                          name="arrow-up"
                          size={14}
                          color="#0F172A"
                        />
                      </Pressable>

                      <Pressable
                        onPress={onMoveDown}
                        disabled={isLast}
                        accessibilityLabel={`Move ${stage.name} down`}
                        className={`p-2 rounded-lg border ${
                          isLast
                            ? "bg-slate-50 border-slate-200 opacity-40"
                            : "bg-white border-brand-border"
                        }`}
                      >
                        <Ionicons
                          name="arrow-down"
                          size={14}
                          color="#0F172A"
                        />
                      </Pressable>
                    </>
                  )}

                  <Pressable
                    onPress={() => setConfirmingDelete(true)}
                    accessibilityLabel={`Delete ${stage.name}`}
                    className="p-2 rounded-lg bg-red-50 border border-red-200"
                  >
                    <Ionicons name="trash-outline" size={14} color="#DC2626" />
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}
