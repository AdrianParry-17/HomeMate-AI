import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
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
import { Expense } from "../../types/domain";
import {
  computeLineTotalVnd,
  parsePositiveQuantity,
  validateExpenseInput,
} from "../../utils/budgetMetrics";
import { formatVnd, parseVndInput } from "../../utils/currency";
import { getTodayHoChiMinhIso } from "../../utils/dates";

interface Props {
  visible: boolean;
  editingExpense: Expense | null;
  onClose: () => void;
  onSaved?: (message: string) => void;
}

export function ExpenseFormModal({
  visible,
  editingExpense,
  onClose,
  onSaved,
}: Props) {
  const { currentProject, addExpense, updateExpense } = useAppStore();

  const [itemName, setItemName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [transactionDate, setTransactionDate] = useState("");
  const [stageId, setStageId] = useState<string>("");
  const [note, setNote] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categories = currentProject?.categories ?? [];
  const stages = useMemo(
    () =>
      [...(currentProject?.stages ?? [])].sort(
        (a, b) => a.sequenceOrder - b.sequenceOrder
      ),
    [currentProject?.stages]
  );

  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    setIsSubmitting(false);
    if (editingExpense) {
      setItemName(editingExpense.itemName);
      setCategoryId(editingExpense.categoryId);
      setQuantity(String(editingExpense.quantity));
      setUnit(editingExpense.unit);
      setUnitPrice(String(editingExpense.unitPrice));
      setTransactionDate(editingExpense.transactionDate);
      setStageId(editingExpense.stageId ?? "");
      setNote(editingExpense.note ?? "");
    } else {
      setItemName("");
      setCategoryId("");
      setQuantity("");
      setUnit("");
      setUnitPrice("");
      setTransactionDate(getTodayHoChiMinhIso());
      setStageId("");
      setNote("");
    }
  }, [visible, editingExpense]);

  const previewTotal = useMemo(() => {
    const q = parsePositiveQuantity(quantity);
    const p = parseVndInput(unitPrice);
    if (q === null || p === null || p <= 0) return null;
    return computeLineTotalVnd(q, p);
  }, [quantity, unitPrice]);

  const handleClose = () => {
    if (isSubmitting) return;
    setErrorMsg(null);
    onClose();
  };

  const handleSave = async () => {
    if (isSubmitting) return;
    setErrorMsg(null);

    const payload = {
      itemName,
      categoryId,
      quantity,
      unit,
      unitPrice,
      transactionDate,
      stageId: stageId || undefined,
      note: note || undefined,
    };

    const clientCheck = validateExpenseInput(
      payload,
      categories.map((c) => c.id)
    );
    if (!clientCheck.ok) {
      setErrorMsg(clientCheck.error);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await (editingExpense
        ? updateExpense(editingExpense.id, payload)
        : addExpense(payload));

      if (!res.ok) {
        setErrorMsg(res.error ?? "Could not save expense.");
        return;
      }

      onSaved?.(res.info ?? "Expense saved.");
      onClose();
    } finally {
      setIsSubmitting(false);
    }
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
        <View className="bg-white rounded-2xl border border-brand-border w-full max-w-[540px] max-h-[92%] overflow-hidden shadow-xl">
          {/* Header */}
          <View className="px-4 sm:px-6 py-4 border-b border-brand-border flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-base font-bold text-brand-navy">
                {editingExpense ? "Edit Expense" : "Add New Expense"}
              </Text>
              <Text className="text-xs text-brand-textMuted mt-0.5">
                {editingExpense
                  ? "Update item details and recalculate totals"
                  : "Record a material or labour expense in whole VND"}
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
                <View className="p-3 rounded-xl bg-red-50 border border-red-200 flex-row items-start gap-2">
                  <Ionicons name="alert-circle" size={16} color="#DC2626" />
                  <Text className="text-xs font-semibold text-red-700 flex-1">
                    {errorMsg}
                  </Text>
                </View>
              )}

              {/* Item Name */}
              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                  ITEM NAME *
                </Text>
                <TextInput
                  value={itemName}
                  onChangeText={(val) => {
                    setItemName(val);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="e.g., Xi măng PCB40"
                  className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                />
              </View>

              {/* Category Selection */}
              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                  CATEGORY *
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {categories.map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          setCategoryId(selected ? "" : cat.id);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        className={`px-3 py-2 rounded-xl border ${
                          selected
                            ? "bg-brand-blueLight border-brand-blue"
                            : "bg-white border-brand-border"
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            selected
                              ? "text-brand-blue"
                              : "text-brand-textSecondary"
                          }`}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Quantity & Unit */}
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    QUANTITY *
                  </Text>
                  <TextInput
                    value={quantity}
                    onChangeText={(val) => {
                      setQuantity(val);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    keyboardType="decimal-pad"
                    placeholder="e.g., 50 or 0.001"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    UNIT *
                  </Text>
                  <TextInput
                    value={unit}
                    onChangeText={(val) => {
                      setUnit(val);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="e.g., bao, kg, m³"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
              </View>

              {/* Unit Price & Date */}
              <View className="flex-col sm:flex-row gap-3">
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    UNIT PRICE (VND) *
                  </Text>
                  <TextInput
                    value={unitPrice}
                    onChangeText={(val) => {
                      setUnitPrice(val);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    keyboardType="numeric"
                    placeholder="e.g., 95,000"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
                <View className="flex-1">
                  <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                    TRANSACTION DATE *
                  </Text>
                  <TextInput
                    value={transactionDate}
                    onChangeText={(val) => {
                      setTransactionDate(val);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="YYYY-MM-DD or DD/MM/YYYY"
                    className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                  />
                </View>
              </View>

              {/* Computed Line Total Preview (FR-09) */}
              <View className="bg-blue-50/70 border border-blue-200 rounded-xl px-3.5 py-2.5 flex-row items-center justify-between">
                <Text className="text-xs font-semibold text-brand-navy">
                  Computed Line Total
                </Text>
                <Text className="text-sm font-bold text-brand-blue">
                  {previewTotal !== null ? formatVnd(previewTotal) : "—"}
                </Text>
              </View>

              {/* Optional Stage */}
              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                  CONSTRUCTION STAGE (OPTIONAL)
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  <Pressable
                    onPress={() => setStageId("")}
                    className={`px-3 py-1.5 rounded-lg border ${
                      stageId === ""
                        ? "bg-brand-blueLight border-brand-blue"
                        : "bg-white border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        stageId === ""
                          ? "text-brand-blue"
                          : "text-brand-textSecondary"
                      }`}
                    >
                      None
                    </Text>
                  </Pressable>
                  {stages.map((st) => {
                    const selected = stageId === st.id;
                    return (
                      <Pressable
                        key={st.id}
                        onPress={() => setStageId(st.id)}
                        className={`px-3 py-1.5 rounded-lg border ${
                          selected
                            ? "bg-brand-blueLight border-brand-blue"
                            : "bg-white border-brand-border"
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            selected
                              ? "text-brand-blue"
                              : "text-brand-textSecondary"
                          }`}
                        >
                          #{st.sequenceOrder} {st.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Optional Note */}
              <View>
                <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-1.5">
                  NOTE (OPTIONAL)
                </Text>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  multiline
                  numberOfLines={2}
                  placeholder="e.g., Đợt 1, supplier invoice..."
                  className="px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-sm text-brand-navy"
                />
              </View>
            </View>
          </ScrollView>

          {/* Footer */}
          <View className="px-4 sm:px-6 py-4 border-t border-brand-border bg-slate-50 flex-row justify-end gap-2.5">
            <Pressable
              onPress={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-brand-border bg-white"
            >
              <Text className="text-xs font-bold text-brand-textSecondary">
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={isSubmitting}
              className={`px-5 py-2.5 rounded-xl bg-brand-blue ${
                isSubmitting ? "opacity-60" : ""
              }`}
            >
              <Text className="text-xs font-bold text-white">
                {isSubmitting
                  ? "Saving..."
                  : editingExpense
                  ? "Save Changes"
                  : "Save Expense"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
