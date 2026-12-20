import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { AiServiceError } from "../../services/aiAssistantService";
import { generateStagePlanLive } from "../../services/liveAiService";
import { AI_SCHEDULE_DISCLAIMER } from "../../services/mockAiSchedule";
import { useAppStore } from "../../store/useAppStore";
import { StageDraft } from "../../types/domain";
import { getTodayHoChiMinhIso, parseFlexibleDateToIso } from "../../utils/dates";
import { STAGE_NAME_MAX, validateStageFields } from "../../utils/stageRules";

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function AiStageDraftModal({ visible, onClose }: Props) {
  const { currentProject, confirmStageDraft } = useAppStore();

  const [projectType, setProjectType] = useState<"new_build" | "renovation">(
    "new_build"
  );
  const [floorCount, setFloorCount] = useState("2");
  const [floorAreaM2, setFloorAreaM2] = useState("90");
  const [startDate, setStartDate] = useState(getTodayHoChiMinhIso());
  const [milestonesNote, setMilestonesNote] = useState("");
  const [saveMode, setSaveMode] = useState<"append" | "replace">("append");

  // Draft lives ONLY in component state until explicit confirmation (BR-08, AC-05)
  const [drafts, setDrafts] = useState<StageDraft[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [disclaimer, setDisclaimer] = useState(AI_SCHEDULE_DISCLAIMER);
  const abortRef = useRef<AbortController | null>(null);

  // Cancel a running request when the modal closes or unmounts.
  useEffect(() => {
    if (!visible) {
      abortRef.current?.abort();
      abortRef.current = null;
      setIsGenerating(false);
    }
    return () => abortRef.current?.abort();
  }, [visible]);

  useEffect(() => {
    if (!visible || !currentProject) return;
    setErrorMsg(null);
    setDrafts([]);
    setProjectType(currentProject.projectType);
    setFloorCount(String(currentProject.floorCount ?? 2));
    setFloorAreaM2(String(currentProject.floorAreaM2 ?? 90));
    setStartDate(currentProject.startDate || getTodayHoChiMinhIso());
    setMilestonesNote("");
    setSaveMode(currentProject.stages.length === 0 ? "replace" : "append");
  }, [visible, currentProject]);

  if (!currentProject) return null;

  const handleDiscardAndClose = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setDrafts([]);
    setErrorMsg(null);
    onClose();
  };

  const handleGenerate = async () => {
    if (isGenerating) return;
    setErrorMsg(null);
    const parsedStart = parseFlexibleDateToIso(startDate);
    if (!parsedStart) {
      setErrorMsg(
        "Expected start date must be a valid date (YYYY-MM-DD or DD/MM/YYYY)."
      );
      return;
    }

    const parsedFloors = floorCount.trim() ? Number(floorCount) : undefined;
    if (
      parsedFloors !== undefined &&
      (!Number.isInteger(parsedFloors) ||
        parsedFloors < 1 ||
        parsedFloors > 20)
    ) {
      setErrorMsg("Floors must be an integer between 1 and 20.");
      return;
    }

    const parsedArea = floorAreaM2.trim() ? Number(floorAreaM2) : undefined;
    if (
      parsedArea !== undefined &&
      (Number.isNaN(parsedArea) || parsedArea <= 0)
    ) {
      setErrorMsg("Floor area must be greater than 0.");
      return;
    }

    // UC-06: real AI draft from the generate-stage-plan Edge Function.
    // Nothing is saved until "Confirm & Save" (ADR-003). 20 s limit (NFR-02).
    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    try {
      const result = await generateStagePlanLive(
        currentProject.id,
        {
          projectType,
          floorCount: parsedFloors,
          floorAreaM2: parsedArea,
          startDate: parsedStart,
          milestonesNote: milestonesNote.trim() || undefined,
        },
        controller.signal
      );
      if (controller.signal.aborted) return;
      setDrafts(result.drafts);
      if (result.disclaimer) setDisclaimer(result.disclaimer);
    } catch (err) {
      if (controller.signal.aborted && !(err instanceof AiServiceError && err.code === "TIMEOUT")) return;
      setErrorMsg(
        err instanceof AiServiceError
          ? `${err.message} You can retry, or add stages manually instead.`
          : "The AI stage plan is unavailable right now. Retry, or add stages manually instead."
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsGenerating(false);
      }
    }
  };

  const updateDraftField = (
    tempId: string,
    patch: Partial<
      Pick<StageDraft, "name" | "plannedStartDate" | "plannedEndDate">
    >
  ) => {
    setDrafts((prev) =>
      prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d))
    );
  };

  const moveDraft = (tempId: string, direction: "up" | "down") => {
    setDrafts((prev) => {
      const idx = prev.findIndex((d) => d.tempId === tempId);
      if (idx === -1) return prev;
      const target = direction === "up" ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy.map((d, i) => ({ ...d, sequenceOrder: i + 1 }));
    });
  };

  const removeDraft = (tempId: string) => {
    setDrafts((prev) =>
      prev
        .filter((d) => d.tempId !== tempId)
        .map((d, i) => ({ ...d, sequenceOrder: i + 1 }))
    );
  };

  // TC-F02-07: each draft row is checked while the owner edits it, with the
  // same rules as the save (name length, valid dates, BR-07 end >= start).
  const draftErrors = drafts.map((d) => {
    const check = validateStageFields({
      name: d.name,
      plannedStartDate: d.plannedStartDate,
      plannedEndDate: d.plannedEndDate,
    });
    return check.ok ? null : check.error;
  });
  const invalidDraftCount = draftErrors.filter(Boolean).length;

  const handleConfirmSave = async () => {
    if (invalidDraftCount > 0) return;
    setErrorMsg(null);
    const res = await confirmStageDraft(drafts, saveMode);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to confirm stage draft.");
      return;
    }
    handleDiscardAndClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDiscardAndClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1 bg-slate-900/50 items-center justify-center p-4"
      >
        <View className="bg-white rounded-2xl border border-brand-border w-full max-w-[640px] max-h-[92%] overflow-hidden shadow-xl">
          {/* Header */}
          <View className="px-4 sm:px-6 py-4 border-b border-brand-border flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-base font-bold text-brand-navy">
                AI Stage Plan Draft
              </Text>
              <Text className="text-xs text-brand-textMuted mt-0.5">
                Project: {currentProject.name}
              </Text>
            </View>
            <Pressable
              onPress={handleDiscardAndClose}
              className="px-3 py-1.5 rounded-lg bg-slate-100"
            >
              <Text className="text-xs font-bold text-brand-textSecondary">
                Discard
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

              {/* Generation Input Panel */}
              <View className="p-4 rounded-xl bg-slate-50 border border-brand-border gap-3">
                <Text className="text-xs font-bold text-brand-navy uppercase tracking-wider">
                  Project Parameters for AI Draft
                </Text>

                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => setProjectType("new_build")}
                    className={`flex-1 py-2 px-3 rounded-lg border items-center ${
                      projectType === "new_build"
                        ? "border-brand-blue bg-brand-blueLight"
                        : "border-brand-border bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        projectType === "new_build"
                          ? "text-brand-blue"
                          : "text-brand-textSecondary"
                      }`}
                    >
                      New Build
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setProjectType("renovation")}
                    className={`flex-1 py-2 px-3 rounded-lg border items-center ${
                      projectType === "renovation"
                        ? "border-brand-blue bg-brand-blueLight"
                        : "border-brand-border bg-white"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        projectType === "renovation"
                          ? "text-brand-blue"
                          : "text-brand-textSecondary"
                      }`}
                    >
                      Renovation
                    </Text>
                  </Pressable>
                </View>

                <View className="flex-col sm:flex-row gap-2.5">
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold text-brand-textMuted mb-1">
                      FLOORS (1-20)
                    </Text>
                    <TextInput
                      value={floorCount}
                      onChangeText={setFloorCount}
                      keyboardType="numeric"
                      className="px-3 py-2 rounded-lg border border-brand-border bg-white text-xs text-brand-navy"
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold text-brand-textMuted mb-1">
                      {"AREA (m²)"}
                    </Text>
                    <TextInput
                      value={floorAreaM2}
                      onChangeText={setFloorAreaM2}
                      keyboardType="decimal-pad"
                      className="px-3 py-2 rounded-lg border border-brand-border bg-white text-xs text-brand-navy"
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold text-brand-textMuted mb-1">
                      START DATE
                    </Text>
                    <TextInput
                      value={startDate}
                      onChangeText={setStartDate}
                      placeholder="YYYY-MM-DD"
                      className="px-3 py-2 rounded-lg border border-brand-border bg-white text-xs text-brand-navy"
                    />
                  </View>
                </View>

                <View>
                  <Text className="text-[11px] font-bold text-brand-textMuted mb-1">
                    KEY MILESTONES / NOTES (OPTIONAL)
                  </Text>
                  <TextInput
                    value={milestonesNote}
                    onChangeText={setMilestonesNote}
                    placeholder="e.g., Complete structural roof before Tet"
                    className="px-3 py-2 rounded-lg border border-brand-border bg-white text-xs text-brand-navy"
                  />
                </View>

                <Pressable
                  onPress={() => void handleGenerate()}
                  disabled={isGenerating}
                  className={`py-2.5 px-4 rounded-xl flex-row items-center justify-center gap-1.5 ${
                    isGenerating ? "bg-slate-400" : "bg-brand-blue"
                  }`}
                >
                  {isGenerating ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="sparkles-outline" size={15} color="#FFFFFF" />
                  )}
                  <Text className="text-xs font-bold text-white">
                    {isGenerating
                      ? "Generating draft (20s limit)..."
                      : drafts.length > 0
                      ? "Regenerate AI Draft"
                      : "Generate AI Draft"}
                  </Text>
                </Pressable>
              </View>

              {/* Editable Draft Review */}
              {drafts.length > 0 && (
                <View className="gap-3">
                  {/* Mandatory Safety Disclaimer (BR-12, NFR-08) */}
                  <View className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex-row items-start gap-2.5">
                    <Ionicons
                      name="warning-outline"
                      size={18}
                      color="#B45309"
                    />
                    <View className="flex-1">
                      <Text className="text-xs font-bold text-amber-900">
                        Unsaved AI Draft · Safety Disclaimer
                      </Text>
                      <Text className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                        {disclaimer}
                      </Text>
                    </View>
                  </View>

                  {currentProject.stages.length > 0 && (
                    <View className="flex-row gap-2">
                      <Pressable
                        onPress={() => setSaveMode("append")}
                        className={`flex-1 py-2 px-3 rounded-lg border items-center ${
                          saveMode === "append"
                            ? "border-brand-blue bg-brand-blueLight"
                            : "border-brand-border bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            saveMode === "append"
                              ? "text-brand-blue"
                              : "text-brand-textSecondary"
                          }`}
                        >
                          Append to Existing ({currentProject.stages.length})
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setSaveMode("replace")}
                        className={`flex-1 py-2 px-3 rounded-lg border items-center ${
                          saveMode === "replace"
                            ? "border-brand-blue bg-brand-blueLight"
                            : "border-brand-border bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-bold ${
                            saveMode === "replace"
                              ? "text-brand-blue"
                              : "text-brand-textSecondary"
                          }`}
                        >
                          Replace Current Schedule
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  <Text className="text-xs font-bold text-brand-navy uppercase tracking-wider">
                    Editable Draft Stages ({drafts.length})
                  </Text>

                  {drafts.map((item, idx) => (
                    <View
                      key={item.tempId}
                      className={`p-3.5 rounded-xl border bg-white gap-2.5 ${
                        draftErrors[idx] ? "border-red-300" : "border-brand-border"
                      }`}
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-xs font-bold text-brand-blue">
                          Stage #{item.sequenceOrder} (will save as Not Started)
                        </Text>

                        <View className="flex-row items-center gap-1">
                          <Pressable
                            onPress={() => moveDraft(item.tempId, "up")}
                            disabled={idx === 0}
                            className={`p-1.5 rounded border border-brand-border ${
                              idx === 0 ? "opacity-40" : ""
                            }`}
                          >
                            <Ionicons
                              name="arrow-up"
                              size={12}
                              color="#0F172A"
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => moveDraft(item.tempId, "down")}
                            disabled={idx === drafts.length - 1}
                            className={`p-1.5 rounded border border-brand-border ${
                              idx === drafts.length - 1 ? "opacity-40" : ""
                            }`}
                          >
                            <Ionicons
                              name="arrow-down"
                              size={12}
                              color="#0F172A"
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => removeDraft(item.tempId)}
                            className="p-1.5 rounded bg-red-50 border border-red-200"
                          >
                            <Ionicons
                              name="trash-outline"
                              size={12}
                              color="#DC2626"
                            />
                          </Pressable>
                        </View>
                      </View>

                      <View>
                        <View className="flex-row items-center justify-between mb-1">
                          <Text className="text-[10px] font-bold text-brand-textMuted">
                            STAGE NAME *
                          </Text>
                          <Text
                            className={`text-[10px] ${
                              item.name.trim().length > STAGE_NAME_MAX
                                ? "text-red-600 font-bold"
                                : "text-brand-textMuted"
                            }`}
                          >
                            {item.name.trim().length}/{STAGE_NAME_MAX}
                          </Text>
                        </View>
                        <TextInput
                          value={item.name}
                          onChangeText={(val) =>
                            updateDraftField(item.tempId, { name: val })
                          }
                          className="px-3 py-2 rounded-lg border border-brand-border bg-slate-50 text-xs text-brand-navy"
                        />
                      </View>

                      <View className="flex-col sm:flex-row gap-2">
                        <View className="flex-1">
                          <Text className="text-[10px] font-bold text-brand-textMuted mb-1">
                            PLANNED START
                          </Text>
                          <TextInput
                            value={item.plannedStartDate}
                            onChangeText={(val) =>
                              updateDraftField(item.tempId, {
                                plannedStartDate: val,
                              })
                            }
                            placeholder="YYYY-MM-DD"
                            className="px-3 py-1.5 rounded-lg border border-brand-border bg-slate-50 text-xs text-brand-navy"
                          />
                        </View>
                        <View className="flex-1">
                          <Text className="text-[10px] font-bold text-brand-textMuted mb-1">
                            PLANNED END
                          </Text>
                          <TextInput
                            value={item.plannedEndDate}
                            onChangeText={(val) =>
                              updateDraftField(item.tempId, {
                                plannedEndDate: val,
                              })
                            }
                            placeholder="YYYY-MM-DD"
                            className="px-3 py-1.5 rounded-lg border border-brand-border bg-slate-50 text-xs text-brand-navy"
                          />
                        </View>
                      </View>

                      {draftErrors[idx] && (
                        <Text className="text-[11px] font-semibold text-red-600">
                          {draftErrors[idx]}
                        </Text>
                      )}

                      {/* H9: Reference key tasks shown during review only */}
                      {item.keyTasks.length > 0 && (
                        <View className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
                          <Text className="text-[10px] font-bold text-brand-textMuted mb-1">
                            REFERENCE TASKS (REVIEW ONLY · NOT SAVED)
                          </Text>
                          {item.keyTasks.map((task, tIdx) => (
                            <Text
                              key={tIdx}
                              className="text-[11px] text-brand-textSecondary"
                            >
                              • {task}
                            </Text>
                          ))}
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>
          </ScrollView>

          {/* Footer */}
          <View className="px-4 sm:px-6 py-4 border-t border-brand-border bg-slate-50 flex-row items-center justify-end gap-2.5">
            {invalidDraftCount > 0 && (
              <Text className="flex-1 text-[11px] font-semibold text-red-600">
                Fix {invalidDraftCount} stage{invalidDraftCount > 1 ? "s" : ""} before saving.
              </Text>
            )}
            <Pressable
              onPress={handleDiscardAndClose}
              className="px-4 py-2.5 rounded-xl border border-brand-border bg-white"
            >
              <Text className="text-xs font-bold text-brand-textSecondary">
                Discard
              </Text>
            </Pressable>

            {drafts.length > 0 && (
              <Pressable
                onPress={handleConfirmSave}
                disabled={invalidDraftCount > 0}
                className={`px-5 py-2.5 rounded-xl bg-brand-blue ${
                  invalidDraftCount > 0 ? "opacity-50" : ""
                }`}
              >
                <Text className="text-xs font-bold text-white">
                  Confirm & Save
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
} 