import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppStore } from "../../store/useAppStore";

interface Props {
  onOpenCreateProject: () => void;
  onOpenInviteCrew: () => void;
}

export function ProjectSwitcher({
  onOpenCreateProject,
  onOpenInviteCrew,
}: Props) {
  const insets = useSafeAreaInsets();
  const {
    currentUser,
    accessibleProjects,
    currentProject,
    selectProject,
    markProjectCompleted,
    deleteProject,
    access,
  } = useAppStore();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const closeDropdown = () => {
    setConfirmDeleteId(null);
    setDropdownOpen(false);
  };

  return (
    <View>
      <Pressable
        onPress={() => setDropdownOpen(true)}
        className="flex-row items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-50 border border-brand-border"
      >
        <Ionicons name="folder-outline" size={15} color="#1E64FF" />
        <Text
          numberOfLines={1}
          className="text-xs sm:text-sm font-bold text-brand-navy max-w-[115px] sm:max-w-[220px]"
        >
          {currentProject ? currentProject.name : "No Project"}
        </Text>
        <Ionicons name="chevron-down" size={14} color="#64748B" />
      </Pressable>

      <Modal
        visible={dropdownOpen}
        transparent
        animationType="fade"
        onRequestClose={closeDropdown}
      >
        <View
          style={{
            paddingTop: insets.top + 64,
            paddingBottom: insets.bottom + 16,
          }}
          className="flex-1 bg-slate-900/30 px-4"
        >
          <Pressable
            onPress={closeDropdown}
            className="absolute inset-0"
            accessibilityLabel="Close project switcher"
          />

          <View className="bg-white rounded-2xl border border-brand-border w-full max-w-[380px] max-h-[85%] p-4 shadow-xl">
            <Text className="text-[11px] font-bold uppercase tracking-wider text-brand-textMuted mb-2.5">
              YOUR PROJECTS ({accessibleProjects.length})
            </Text>

            {accessibleProjects.length === 0 ? (
              <Text className="text-xs text-brand-textMuted py-2 mb-2">
                No projects available yet.
              </Text>
            ) : (
              <ScrollView className="max-h-[340px] mb-3">
                <View className="gap-2">
                  {accessibleProjects.map((proj) => {
                    const isSelected = proj.id === currentProject?.id;
                    const isOwner = proj.ownerId === currentUser?.id;
                    const isConfirmingDelete = confirmDeleteId === proj.id;

                    return (
                      <View
                        key={proj.id}
                        className={`p-3 rounded-xl border ${
                          isSelected
                            ? "bg-brand-blueLight border-brand-blue"
                            : "bg-white border-brand-border"
                        }`}
                      >
                        <Pressable
                          onPress={() => {
                            selectProject(proj.id);
                            closeDropdown();
                          }}
                          className="flex-row items-center justify-between"
                        >
                          <View className="flex-1 pr-2">
                            <Text
                              className={`text-xs font-bold ${
                                isSelected
                                  ? "text-brand-blue"
                                  : "text-brand-navy"
                              }`}
                            >
                              {proj.name}
                            </Text>
                            <Text className="text-[11px] text-brand-textMuted mt-0.5">
                              {isOwner ? "Household Owner" : "Crew Leader"} ·{" "}
                              {proj.status === "active"
                                ? "Active"
                                : "Completed"}
                            </Text>
                          </View>
                          {isSelected && (
                            <Ionicons
                              name="checkmark-circle"
                              size={18}
                              color="#1E64FF"
                            />
                          )}
                        </Pressable>

                        {isOwner && (
                          <View className="mt-2 pt-2 border-t border-slate-200/70">
                            {isConfirmingDelete ? (
                              <View className="flex-row items-center justify-between gap-2">
                                <Text className="text-[11px] font-semibold text-red-700">
                                  Delete this project?
                                </Text>
                                <View className="flex-row items-center gap-1.5">
                                  <Pressable
                                    onPress={() => setConfirmDeleteId(null)}
                                    className="px-2.5 py-1 rounded-md bg-slate-100"
                                  >
                                    <Text className="text-[10px] font-bold text-brand-textSecondary">
                                      Cancel
                                    </Text>
                                  </Pressable>
                                  <Pressable
                                    onPress={() => {
                                      deleteProject(proj.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-red-600"
                                  >
                                    <Text className="text-[10px] font-bold text-white">
                                      Confirm Delete
                                    </Text>
                                  </Pressable>
                                </View>
                              </View>
                            ) : (
                              <View className="flex-row items-center justify-between">
                                {proj.status === "active" ? (
                                  <Pressable
                                    onPress={() =>
                                      markProjectCompleted(proj.id)
                                    }
                                  >
                                    <Text className="text-[11px] font-semibold text-brand-textSecondary underline">
                                      Mark as Completed
                                    </Text>
                                  </Pressable>
                                ) : (
                                  <View />
                                )}

                                <Pressable
                                  onPress={() => setConfirmDeleteId(proj.id)}
                                  className="flex-row items-center gap-1 px-2 py-0.5 rounded bg-red-50 border border-red-200"
                                >
                                  <Ionicons
                                    name="trash-outline"
                                    size={12}
                                    color="#DC2626"
                                  />
                                  <Text className="text-[10px] font-bold text-red-600">
                                    Delete
                                  </Text>
                                </Pressable>
                              </View>
                            )}
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            <View className="pt-2 border-t border-brand-border gap-2">
              <Pressable
                onPress={() => {
                  closeDropdown();
                  onOpenCreateProject();
                }}
                className="flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl bg-brand-blue"
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text className="text-xs font-bold text-white">
                  New Project
                </Text>
              </Pressable>

              {access.isOwner && currentProject && (
                <Pressable
                  onPress={() => {
                    closeDropdown();
                    onOpenInviteCrew();
                  }}
                  className="flex-row items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 border border-brand-border"
                >
                  <Ionicons name="people-outline" size={16} color="#0F172A" />
                  <Text className="text-xs font-bold text-brand-navy">
                    Invite Crew Leader
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}