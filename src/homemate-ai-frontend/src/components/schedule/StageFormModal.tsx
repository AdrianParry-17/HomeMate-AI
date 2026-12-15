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
import { StageSummary } from "../../types/domain";
import { STAGE_NAME_MAX } from "../../utils/stageRules";

interface Props {
  visible: boolean;
  editingStage: StageSummary | null;
  onClose: () => void;
}

export function StageFormModal({ visible, editingStage, onClose }: Props) {
  const { addStage, updateStage } = useAppStore();

  const [name, setName] = useState("");
  const [plannedStart, setPlannedStart] = useState("");
  const [plannedEnd, setPlannedEnd] = useState("");
  const [actualStart, setActualStart] = useState("");
  const [actualEnd, setActualEnd] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    if (editingStage) {
      setName(editingStage.name);
      setPlannedStart(editingStage.plannedStartDate ?? "");
      setPlannedEnd(editingStage.plannedEndDate ?? "");
      setActualStart(editingStage.actualStartDate ?? "");
      setActualEnd(editingStage.actualEndDate ?? "");
    } else {
      setName("");
      setPlannedStart("");
      setPlannedEnd("");
      setActualStart("");
      setActualEnd("");
    }
  }, [visible, editingStage]);

  const handleClose = () => {
    setErrorMsg(null);
    onClose();
  };

  const handleSave = () => {
    setErrorMsg(null);
    const res = editingStage
      ? updateStage(editingStage.id, {
          name,
          plannedStartDate: plannedStart,
          plannedEndDate: plannedEnd,
          actualStartDate: actualStart,
          actualEndDate: actualEnd,
        })
      : addStage({
          name,
          plannedStartDate: plannedStart,
          plannedEndDate: plannedEnd,
        });

    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to save stage.");
      return;
    }

    handleClose();
  };

  const trimmedLen = name.trim().length;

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
                {editingStage ? "Edit Construction Stage" : "Add New Stage"}
              </Text>
              <Text className="text-xs text-brand-textMuted mt-0.5">
                {editingStage
                  ? "Update stage name and schedule dates"
                  : "New stages start with status Not Started"}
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
            <View className="gap-3.5 pb-2">
              {errorMsg && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <Text className="text-xs font-semibold text-red-700">
                    {errorMsg}
                  </Text>
                </View>
              )}

              <View>
                <View className="flex-row items-center justify-between mb-1.5">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted">
                    STAGE NAME *
                  </Text>
                  <Text
                    className={`text-[11px] font-semibold ${
                      trimmedLen > STAGE_NAME_MAX
                        ? "text-red-600"
                        : "text-brand-textMuted"
                    }`}
                  >
                    {trimmedLen}/{STAGE_NAME_MAX}
                  </Text>
                </View>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g., Foundation & Basement"
                  className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                />
              </View>

              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    PLANNED START
                  </Text>
                  <TextInput
                    value={plannedStart}
                    onChangeText={setPlannedStart}
                    placeholder="YYYY-MM-DD or DD/MM/YYYY"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    PLANNED END
                  </Text>
                  <TextInput
                    value={plannedEnd}
                    onChangeText={setPlannedEnd}
                    placeholder="YYYY-MM-DD or DD/MM/YYYY"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
              </View>

              {editingStage && (
                <View className="flex-col sm:flex-row gap-3">
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                      ACTUAL START
                    </Text>
                    <TextInput
                      value={actualStart}
                      onChangeText={setActualStart}
                      placeholder="YYYY-MM-DD or DD/MM/YYYY"
                      className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                      ACTUAL END
                    </Text>
                    <TextInput
                      value={actualEnd}
                      onChangeText={setActualEnd}
                      placeholder="YYYY-MM-DD or DD/MM/YYYY"
                      className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                    />
                  </View>
                </View>
              )}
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
              <Text className="text-xs font-bold text-white">
                {editingStage ? "Save Changes" : "Add Stage"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}