import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { setWorkerActive } from "../../services/attendanceRepository";
import { Worker } from "../../types/attendance";
import { formatRate } from "../../utils/wages";
import { WorkerFormModal } from "./WorkerFormModal";

interface Props {
  projectId: string;
  workers: Worker[];
  onChanged: (message: string, isError?: boolean) => void;
}

// UC-08 / FR-17, FR-18: worker profiles (owner only). There is no delete:
// a worker with history can only be deactivated.
export function WorkersPanel({ projectId, workers, onChanged }: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Worker | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const active = workers.filter((w) => w.isActive);
  const inactive = workers.filter((w) => !w.isActive);

  const toggle = async (w: Worker) => {
    setBusyId(w.id);
    const res = await setWorkerActive(w.id, !w.isActive);
    setBusyId(null);
    setConfirmId(null);
    if (!res.ok) onChanged(res.error ?? "Could not change the worker.", true);
    else onChanged(w.isActive ? `${w.fullName} deactivated. Their history is kept.` : `${w.fullName} reactivated.`);
  };

  const card = (w: Worker) => (
    <View
      key={w.id}
      className={`p-4 rounded-xl border ${w.isActive ? "bg-white border-brand-border" : "bg-slate-50 border-slate-200"}`}
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-2 flex-wrap">
            <Text className="text-sm font-bold text-brand-navy">{w.fullName}</Text>
            <View className={`px-2 py-0.5 rounded-full ${w.isActive ? "bg-emerald-50" : "bg-slate-200"}`}>
              <Text className={`text-[10px] font-bold ${w.isActive ? "text-emerald-700" : "text-slate-600"}`}>
                {w.isActive ? "Active" : "Inactive"}
              </Text>
            </View>
          </View>
          <Text className="text-xs text-brand-textMuted mt-0.5">
            {w.trade} · {formatRate(w.agreedRate, w.rateType)}
          </Text>
          <Text className="text-xs text-brand-textMuted mt-0.5">{w.phone ? `Phone ${w.phone}` : "No phone"}</Text>
        </View>
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => {
              setEditing(w);
              setFormOpen(true);
            }}
            className="px-3 py-2 rounded-lg border border-brand-border bg-white"
          >
            <Text className="text-xs font-bold text-brand-navy">Edit</Text>
          </Pressable>
          <Pressable
            onPress={() => (w.isActive ? setConfirmId(w.id) : toggle(w))}
            disabled={busyId === w.id}
            className="px-3 py-2 rounded-lg border border-brand-border bg-white"
          >
            <Text className="text-xs font-bold text-brand-navy">{w.isActive ? "Deactivate" : "Reactivate"}</Text>
          </Pressable>
        </View>
      </View>
      {confirmId === w.id
        ? (
          <View className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 gap-2">
            <Text className="text-xs text-amber-800">
              Deactivate {w.fullName}? Their attendance history and wages are kept, but no new attendance can be
              recorded.
            </Text>
            <View className="flex-row justify-end gap-2">
              <Pressable onPress={() => setConfirmId(null)} className="px-3 py-2 rounded-lg bg-white border border-brand-border">
                <Text className="text-xs font-bold text-brand-navy">Cancel</Text>
              </Pressable>
              <Pressable onPress={() => toggle(w)} className="px-3 py-2 rounded-lg bg-amber-600">
                <Text className="text-xs font-bold text-white">Deactivate</Text>
              </Pressable>
            </View>
          </View>
        )
        : null}
    </View>
  );

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-bold text-brand-navy">
          Workers ({active.length} active{inactive.length ? `, ${inactive.length} inactive` : ""})
        </Text>
        <Pressable
          onPress={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          className="flex-row items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-brand-blue"
        >
          <Ionicons name="person-add-outline" size={15} color="#FFFFFF" />
          <Text className="text-xs font-bold text-white">Add Worker</Text>
        </Pressable>
      </View>

      {workers.length === 0
        ? (
          <View className="p-6 rounded-xl border border-dashed border-brand-border items-center">
            <Text className="text-xs text-brand-textMuted">No workers yet. Add the first worker to record attendance.</Text>
          </View>
        )
        : null}
      {active.map(card)}
      {inactive.length ? <Text className="text-xs font-bold text-brand-textMuted mt-2">Inactive workers</Text> : null}
      {inactive.map(card)}

      <WorkerFormModal
        visible={formOpen}
        projectId={projectId}
        editingWorker={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(msg) => {
          setFormOpen(false);
          onChanged(msg);
        }}
      />
    </View>
  );
}
