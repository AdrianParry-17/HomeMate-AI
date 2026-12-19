import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { createWorker, updateWorker } from "../../services/attendanceRepository";
import { RateType, Worker } from "../../types/attendance";
import { formatLiveVndInput } from "../../utils/currency";
import { validateWorkerInput, WorkerFormInput } from "../../utils/wages";

interface Props {
  visible: boolean;
  projectId: string;
  editingWorker: Worker | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const EMPTY: WorkerFormInput = { fullName: "", phone: "", trade: "", rateType: "", agreedRate: "" };

// UC-08: add or edit a worker profile (owner only).
export function WorkerFormModal({ visible, projectId, editingWorker, onClose, onSaved }: Props) {
  const [form, setForm] = useState<WorkerFormInput>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof WorkerFormInput, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setErrors({});
    setServerError(null);
    setForm(
      editingWorker
        ? {
          fullName: editingWorker.fullName,
          phone: editingWorker.phone ?? "",
          trade: editingWorker.trade,
          rateType: editingWorker.rateType,
          agreedRate: editingWorker.agreedRate ? formatLiveVndInput(String(editingWorker.agreedRate)) : "",
        }
        : EMPTY,
    );
  }, [visible, editingWorker]);

  const set = (key: keyof WorkerFormInput, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const rateChanged = editingWorker && editingWorker.agreedRate !== undefined &&
    form.agreedRate.replace(/[^0-9]/g, "") !== String(editingWorker.agreedRate);

  const handleSave = async () => {
    setServerError(null);
    const check = validateWorkerInput(form);
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }
    setSaving(true);
    const res = editingWorker
      ? await updateWorker(editingWorker.id, check.data)
      : await createWorker(projectId, check.data);
    setSaving(false);
    if (!res.ok) {
      setServerError(res.error ?? "Could not save the worker.");
      return;
    }
    onSaved(editingWorker ? `Updated ${check.data.fullName}.` : `Added ${check.data.fullName}.`);
  };

  const field = (
    key: keyof WorkerFormInput,
    label: string,
    placeholder: string,
    opts: { keyboard?: "default" | "number-pad" | "phone-pad"; live?: boolean } = {},
  ) => (
    <View>
      <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">{label}</Text>
      <TextInput
        value={form[key]}
        onChangeText={(v) => set(key, opts.live ? formatLiveVndInput(v) : v)}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={opts.keyboard ?? "default"}
        className={`px-3.5 py-2.5 rounded-xl border bg-slate-50 text-sm text-brand-navy ${
          errors[key] ? "border-red-400" : "border-brand-border"
        }`}
      />
      {errors[key] ? <Text className="text-[11px] font-semibold text-red-600 mt-1">{errors[key]}</Text> : null}
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 bg-slate-900/50 items-center justify-center p-4"
      >
        <View className="bg-white rounded-2xl border border-brand-border w-full max-w-[520px] max-h-[92%] overflow-hidden shadow-xl">
          <View className="px-4 sm:px-6 py-4 border-b border-brand-border flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-base font-bold text-brand-navy">
                {editingWorker ? "Edit Worker" : "Add Worker"}
              </Text>
              <Text className="text-xs text-brand-textMuted mt-0.5">
                Name, trade and agreed pay. Phone is optional.
              </Text>
            </View>
            <Pressable onPress={onClose} className="px-3 py-1.5 rounded-lg bg-slate-100">
              <Text className="text-xs font-bold text-brand-textSecondary">Close</Text>
            </Pressable>
          </View>

          <ScrollView className="p-4 sm:p-6">
            <View className="gap-3.5 pb-2">
              {serverError
                ? (
                  <View className="p-3 rounded-xl bg-red-50 border border-red-200 flex-row items-start gap-2">
                    <Ionicons name="alert-circle" size={16} color="#B91C1C" />
                    <Text className="text-xs font-semibold text-red-700 flex-1">{serverError}</Text>
                  </View>
                )
                : null}

              {field("fullName", "Full name *", "e.g. Võ Văn Sáu")}
              {field("trade", "Trade *", "e.g. Mason, Electrician")}
              {field("phone", "Phone (optional)", "0901234567", { keyboard: "phone-pad" })}

              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                  Pay type *
                </Text>
                <View className="flex-row gap-2">
                  {(["daily", "hourly"] as RateType[]).map((t) => (
                    <Pressable
                      key={t}
                      onPress={() => set("rateType", t)}
                      className={`flex-1 px-3 py-2.5 rounded-xl border items-center ${
                        form.rateType === t ? "bg-brand-blueLight border-brand-blue" : "bg-white border-brand-border"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${form.rateType === t ? "text-brand-blue" : "text-brand-navy"}`}
                      >
                        {t === "daily" ? "Per day" : "Per hour"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {errors.rateType
                  ? <Text className="text-[11px] font-semibold text-red-600 mt-1">{errors.rateType}</Text>
                  : null}
              </View>

              {field(
                "agreedRate",
                `Agreed rate (VND ${form.rateType === "hourly" ? "per hour" : "per day"}) *`,
                "450,000",
                { keyboard: "number-pad", live: true },
              )}

              {rateChanged
                ? (
                  <View className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <Text className="text-xs text-amber-800">
                      The new rate applies only to attendance recorded from now on. Existing records keep the rate
                      they were saved with.
                    </Text>
                  </View>
                )
                : null}
            </View>
          </ScrollView>

          <View className="px-4 sm:px-6 py-4 border-t border-brand-border bg-slate-50 flex-row justify-end gap-2.5">
            <Pressable onPress={onClose} className="px-4 py-2.5 rounded-xl border border-brand-border bg-white">
              <Text className="text-xs font-bold text-brand-navy">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={saving}
              className={`px-4 py-2.5 rounded-xl ${saving ? "bg-slate-300" : "bg-brand-blue"}`}
            >
              <Text className="text-xs font-bold text-white">
                {saving ? "Saving…" : editingWorker ? "Save Changes" : "Add Worker"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
