import React, { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAppStore } from "../../store/useAppStore";
import { StageStatus, StageSummary } from "../../types/domain";
import { getTodayHoChiMinhIso } from "../../utils/dates";
import {
  formatStageStatusLabel,
  getAllowedNextStatuses,
  STAGE_NOTE_MAX,
} from "../../utils/stageRules";

interface Props {
  visible: boolean;
  stage: StageSummary | null;
  onClose: () => void;
}

export function StageProgressModal({ visible, stage, onClose }: Props) {
  const { access, updateStageProgress } = useAppStore();

  const [targetStatus, setTargetStatus] = useState<StageStatus>("not_started");
  const [actualStart, setActualStart] = useState("");
  const [actualEnd, setActualEnd] = useState("");
  const [progressNote, setProgressNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !stage) return;
    setErrorMsg(null);
    setTargetStatus(stage.status);
    setActualStart(stage.actualStartDate ?? "");
    setActualEnd(stage.actualEndDate ?? "");
    setProgressNote(stage.progressNote ?? "");
  }, [visible, stage]);

  if (!stage) return null;

  const allowedNext = getAllowedNextStatuses(stage.status, access.isOwner);
  const selectableStatuses: StageStatus[] = [stage.status, ...allowedNext];

  const handleSelectStatus = (next: StageStatus) => {
    setErrorMsg(null);
    setTargetStatus(next);
    const today = getTodayHoChiMinhIso();

    if (stage.status === "not_started" && next === "in_progress") {
      setActualStart(stage.actualStartDate || today);
      setActualEnd("");
    } else if (stage.status === "in_progress" && next === "not_started") {
      setActualStart("");
      setActualEnd("");
    } else if (stage.status === "in_progress" && next === "completed") {
      setActualStart(stage.actualStartDate || today);
      setActualEnd(stage.actualEndDate || today);
    } else if (stage.status === "completed" && next === "in_progress") {
      setActualEnd("");
    } else {
      setActualStart(stage.actualStartDate ?? "");
      setActualEnd(stage.actualEndDate ?? "");
    }
  };

  const handleClose = () => {
    setErrorMsg(null);
    onClose();
  };

  const handleSave = () => {
    setErrorMsg(null);
    const res = updateStageProgress(stage.id, {
      status: targetStatus,
      actualStartDate: actualStart,
      actualEndDate: actualEnd,
      progressNote,
    });

    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to update stage progress.");
      return;
    }

    handleClose();
  };

  const getStatusActionLabel = (s: StageStatus) => {
    if (s === stage.status) {
      return `Keep: ${formatStageStatusLabel(s)}`;
    }
    if (stage.status === "not_started" && s === "in_progress") {
      return "Start Stage (In Progress)";
    }
    if (stage.status === "in_progress" && s === "not_started") {
      return "Undo to Not Started";
    }
    if (stage.status === "in_progress" && s === "completed") {
      return "Mark Completed";
    }
    if (stage.status === "completed" && s === "in_progress") {
      return "Reopen (In Progress)";
    }
    return formatStageStatusLabel(s);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-slate-900/50 items-center justify-center p-4"
      >
        <View className="bg-white rounded-2xl border border-brand-border w-full max-w-[480px] max-h-[90%] overflow-hidden shadow-xl">
          <View className="px-4 sm:px-6 py-4 border-b border-brand-border flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-base font-bold text-brand-navy">
                Update Stage Progress
              </Text>
              <Text
                numberOfLines={1}
                className="text-xs text-brand-textMuted mt-0.5"
              >
                #{stage.sequenceOrder} · {stage.name}
              </Text>
            </View>
            <Pressable
              onPress={handleClose}
              className="px-3 py-1.5 rounded-lg bg-slate-100"
            >
              <Text className="text-xs font-bold text-brand-textSecondary">
                Close
              </Text>
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            className="p-4 sm:p-6"
          >
            <View className="gap-4 pb-2">
              {errorMsg && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <Text className="text-xs font-semibold text-red-700">
                    {errorMsg}
                  </Text>
                </View>
              )}

              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-2">
                  STATUS TRANSITION (CURRENT:{" "}
                  {formatStageStatusLabel(stage.status).toUpperCase()})
                </Text>

                <View className="gap-2">
                  {selectableStatuses.map((statusOption) => {
                    const active = targetStatus === statusOption;
                    return (
                      <Pressable
                        key={statusOption}
                        onPress={() => handleSelectStatus(statusOption)}
                        className={`px-3.5 py-2.5 rounded-xl border ${
                          active
                            ? "border-brand-blue bg-brand-blueLight"
                            : "border-brand-border bg-white"
                        }`}
                      >
                        <Text
                          className={`text-xs font-bold ${
                            active
                              ? "text-brand-blue"
                              : "text-brand-textSecondary"
                          }`}
                        >
                          {getStatusActionLabel(statusOption)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {stage.status === "completed" && !access.isOwner && (
                  <Text className="text-[11px] text-brand-textMuted mt-2">
                    Only the Household Owner can reopen a completed stage.
                  </Text>
                )}
              </View>

              {(targetStatus === "in_progress" ||
                targetStatus === "completed") && (
                <View className="flex-col sm:flex-row gap-3">
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                      ACTUAL START DATE
                    </Text>
                    <TextInput
                      value={actualStart}
                      onChangeText={setActualStart}
                      placeholder="YYYY-MM-DD or DD/MM/YYYY"
                      className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                    />
                  </View>

                  {targetStatus === "completed" && (
                    <View className="flex-1">
                      <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                        ACTUAL END DATE *
                      </Text>
                      <TextInput
                        value={actualEnd}
                        onChangeText={setActualEnd}
                        placeholder="YYYY-MM-DD or DD/MM/YYYY"
                        className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                      />
                    </View>
                  )}
                </View>
              )}

              <View>
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted">
                    PROGRESS NOTE
                  </Text>
                  <Text className="text-[11px] text-brand-textMuted">
                    {progressNote.trim().length}/{STAGE_NOTE_MAX}
                  </Text>
                </View>
                <TextInput
                  value={progressNote}
                  onChangeText={setProgressNote}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  placeholder="Enter site progress updates or observations..."
                  className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy min-h-[84px]"
                />
              </View>
            </View>
          </ScrollView>

          <View className="px-4 sm:px-6 py-4 border-t border-brand-border bg-slate-50 flex-row justify-end gap-2.5">
            <Pressable
              onPress={handleClose}
              className="px-4 py-2.5 rounded-xl border border-brand-border bg-white"
            >
              <Text className="text-xs font-bold text-brand-textSecondary">
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              className="px-5 py-2.5 rounded-xl bg-brand-blue"
            >
              <Text className="text-xs font-bold text-white">Save Update</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}