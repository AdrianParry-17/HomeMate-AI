import React, { useState } from "react";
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
import { MAX_ACTIVE_PROJECTS, useAppStore } from "../../store/useAppStore";
import { parseVndInput } from "../../utils/currency";

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function CreateProjectModal({ visible, onClose }: Props) {
  const { createProject, projects, currentUser } = useAppStore();

  const [name, setName] = useState("");
  const [projectType, setProjectType] = useState<"new_build" | "renovation">(
    "new_build"
  );
  const [floorCount, setFloorCount] = useState("2");
  const [floorAreaM2, setFloorAreaM2] = useState("90");
  const [startDate, setStartDate] = useState("2026-12-15");
  const [budgetInput, setBudgetInput] = useState("500,000,000");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCount = projects.filter(
    (p) => p.ownerId === currentUser?.id && p.status === "active"
  ).length;

  const handleClose = () => {
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    const parsedFloors = floorCount.trim() ? Number(floorCount) : undefined;
    const parsedArea = floorAreaM2.trim() ? Number(floorAreaM2) : undefined;
    const parsedBudget = parseVndInput(budgetInput);

    if (parsedBudget === null || parsedBudget <= 0) {
      setErrorMsg(
        "Please enter a valid positive VND amount (e.g., 500,000,000 or 500.000.000)."
      );
      return;
    }

    const res = await createProject({
      name,
      projectType,
      floorCount: parsedFloors,
      floorAreaM2: parsedArea,
      startDate,
      totalPlannedBudget: parsedBudget,
    });

    if (!res.ok) {
      setErrorMsg(res.error ?? "Unable to create project.");
      return;
    }

    setName("");
    handleClose();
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
            <View>
              <Text className="text-base font-bold text-brand-navy">
                Create New Project
              </Text>
              <Text className="text-xs text-brand-textMuted mt-0.5">
                Active projects: {activeCount}/{MAX_ACTIVE_PROJECTS}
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
              {activeCount >= MAX_ACTIVE_PROJECTS && (
                <View className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                  <Text className="text-xs font-bold text-red-800">
                    Active Project Limit Reached
                  </Text>
                  <Text className="text-[11px] text-red-700 mt-1">
                    You can manage up to {MAX_ACTIVE_PROJECTS} active projects
                    simultaneously. Complete or delete an existing project
                    first.
                  </Text>
                </View>
              )}

              {errorMsg && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <Text className="text-xs font-semibold text-red-700">
                    {errorMsg}
                  </Text>
                </View>
              )}

              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                  PROJECT NAME *
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g., Thu Duc 3-floor house"
                  className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                />
              </View>

              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                  PROJECT TYPE
                </Text>
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => setProjectType("new_build")}
                    className={`flex-1 py-2.5 px-3 rounded-xl border items-center ${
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
                    className={`flex-1 py-2.5 px-3 rounded-xl border items-center ${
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
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    FLOORS (1-20)
                  </Text>
                  <TextInput
                    value={floorCount}
                    onChangeText={setFloorCount}
                    keyboardType="numeric"
                    placeholder="2"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    {"FLOOR AREA (m²)"}
                  </Text>
                  <TextInput
                    value={floorAreaM2}
                    onChangeText={setFloorAreaM2}
                    keyboardType="decimal-pad"
                    placeholder="90"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
              </View>

              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    START DATE
                  </Text>
                  <TextInput
                    value={startDate}
                    onChangeText={setStartDate}
                    placeholder="YYYY-MM-DD"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    PLANNED BUDGET (VND) *
                  </Text>
                  <TextInput
                    value={budgetInput}
                    onChangeText={setBudgetInput}
                    keyboardType="numeric"
                    placeholder="500,000,000"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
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
              onPress={handleSubmit}
              className="px-5 py-2.5 rounded-xl bg-brand-blue"
            >
              <Text className="text-xs font-bold text-white">
                Create Project
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}