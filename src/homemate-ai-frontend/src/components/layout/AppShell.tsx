import { Ionicons } from "@expo/vector-icons";
import { usePathname, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useAppStore } from "../../store/useAppStore";
import { WorkspaceTab } from "../../types/domain";
import { getRoleLabel } from "../../utils/roles";
import { CreateProjectModal } from "../modals/CreateProjectModal";
import { InviteCrewModal } from "../modals/InviteCrewModal";
import { ProjectSwitcher } from "./ProjectSwitcher";

interface NavItem {
  key: WorkspaceTab;
  label: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    route: "/(app)/dashboard",
    icon: "grid-outline",
  },
  {
    key: "expenses",
    label: "Expense Tracker",
    route: "/(app)/expenses",
    icon: "calculator-outline",
  },
  {
    key: "schedule",
    label: "Construction Schedule",
    route: "/(app)/schedule",
    icon: "calendar-outline",
  },
  {
    key: "attendance",
    label: "Worker Attendance",
    route: "/(app)/attendance",
    icon: "people-outline",
  },
  {
    key: "assistant",
    label: "AI Assistant",
    route: "/(app)/assistant",
    icon: "flash-outline",
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 768;
  const pathname = usePathname();
  const router = useRouter();

  const {
    currentUser,
    currentProject,
    projects,
    access,
    pendingInvitationsForUser,
    acceptInvitation,
    declineInvitation,
    signOut,
  } = useAppStore();

  const roleLabel = getRoleLabel(currentUser, currentProject, access);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);

  const visibleNavItems = ALL_NAV_ITEMS.filter((item) =>
    access.allowedTabs.includes(item.key)
  );

  const initials =
    currentUser?.fullName
      .split(" ")
      .slice(0, 2)
      .map((s) => s[0])
      .join("")
      .toUpperCase() || "HM";

  const handleSignOut = () => {
    setMobileMenuOpen(false);
    signOut();
    router.replace("/(auth)/login");
  };

  const renderSidebarContent = () => (
    <View className="flex-1 bg-white justify-between p-4">
      <View>
        <Text className="px-3 py-2 text-[11px] font-bold tracking-wider text-brand-textMuted uppercase">
          WORKSPACE
        </Text>

        <View className="gap-1 mt-1">
          {visibleNavItems.map((item) => {
            const isActive = pathname.includes(item.key);
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  setMobileMenuOpen(false);
                  router.push(item.route as any);
                }}
                className={`flex-row items-center gap-3 px-3 py-2.5 rounded-xl ${
                  isActive ? "bg-brand-blueLight" : "bg-transparent"
                }`}
              >
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={isActive ? "#1E64FF" : "#64748B"}
                />
                <Text
                  className={`text-sm ${
                    isActive
                      ? "font-bold text-brand-blue"
                      : "font-medium text-brand-textSecondary"
                  }`}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {access.isOwner && currentProject && (
          <Pressable
            onPress={() => {
              setMobileMenuOpen(false);
              setInviteModalOpen(true);
            }}
            className="mt-5 flex-row items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-brand-blue bg-blue-50/40"
          >
            <Ionicons name="person-add-outline" size={16} color="#1E64FF" />
            <Text className="text-xs font-bold text-brand-blue">
              Invite Crew Leader
            </Text>
          </Pressable>
        )}
      </View>

      <View className="gap-3 pt-4 border-t border-brand-border">
        <View className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3">
          <View className="flex-row items-center gap-2 mb-1">
            <View className="w-2 h-2 rounded-full bg-emerald-500" />
            <Text className="text-xs font-bold text-emerald-900">
              {currentProject ? "Active Project" : "Ready to Start"}
            </Text>
          </View>
          <Text className="text-[11px] text-emerald-800">
            Role: {roleLabel}
          </Text>
        </View>

        <Pressable
          onPress={handleSignOut}
          className="flex-row items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-100"
        >
          <Ionicons name="log-out-outline" size={16} color="#475569" />
          <Text className="text-xs font-bold text-brand-textSecondary">
            Sign Out
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-brand-bg" edges={["top", "bottom"]}>
      {/* Top Header (NFR-05: 360px safe without horizontal overflow) */}
      <View className="h-16 bg-white border-b border-brand-border px-3 sm:px-6 flex-row items-center justify-between z-20">
        <View className="flex-1 min-w-0 flex-row items-center gap-2 pr-2">
          {!isDesktop && (
            <Pressable
              onPress={() => setMobileMenuOpen(true)}
              className="p-2 rounded-lg bg-slate-100 shrink-0"
              accessibilityLabel="Open navigation menu"
            >
              <Ionicons name="menu" size={20} color="#0F172A" />
            </Pressable>
          )}

          <View className="flex-row items-center gap-2 shrink-0">
            <View className="bg-brand-blue px-2 py-1 rounded-lg">
              <Text className="text-white font-black text-xs tracking-wider">
                HM
              </Text>
            </View>
            {isDesktop && (
              <Text className="text-lg font-bold text-brand-navy">
                HomeMate <Text className="text-brand-blue">AI</Text>
              </Text>
            )}
          </View>

          <View className="min-w-0 flex-shrink">
            <ProjectSwitcher
              onOpenCreateProject={() => setCreateModalOpen(true)}
              onOpenInviteCrew={() => setInviteModalOpen(true)}
            />
          </View>
        </View>

        <View className="flex-row items-center gap-2.5 shrink-0">
          <View className="w-8 h-8 rounded-full bg-brand-blueLight border border-blue-200 items-center justify-center">
            <Text className="text-xs font-bold text-brand-blue">{initials}</Text>
          </View>
          {isDesktop && (
            <View>
              <Text className="text-xs font-bold text-brand-navy">
                {currentUser?.fullName}
              </Text>
              <Text className="text-[10px] text-brand-textMuted">
                {roleLabel}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Main Layout */}
      <View className="flex-1 flex-row">
        {isDesktop && (
          <View className="w-[250px] border-r border-brand-border bg-white">
            {renderSidebarContent()}
          </View>
        )}

        {!isDesktop && (
          <Modal
            visible={mobileMenuOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setMobileMenuOpen(false)}
          >
            <View className="flex-1 flex-row bg-slate-900/40">
              <View
                style={{
                  paddingTop: insets.top,
                  paddingBottom: insets.bottom,
                }}
                className="w-[260px] h-full bg-white shadow-2xl"
              >
                <View className="h-16 px-4 border-b border-brand-border flex-row items-center justify-between">
                  <Text className="text-base font-bold text-brand-navy">
                    HomeMate <Text className="text-brand-blue">AI</Text>
                  </Text>
                  <Pressable
                    onPress={() => setMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg bg-slate-100"
                  >
                    <Ionicons name="close" size={18} color="#0F172A" />
                  </Pressable>
                </View>
                {renderSidebarContent()}
              </View>
              <Pressable
                className="flex-1"
                onPress={() => setMobileMenuOpen(false)}
              />
            </View>
          </Modal>
        )}

        <ScrollView className="flex-1 p-4 md:p-6">
          {pendingInvitationsForUser.map((inv) => {
            const invProj = projects.find((p) => p.id === inv.projectId);
            return (
              <View
                key={inv.id}
                className="mb-4 p-4 rounded-2xl bg-blue-50 border border-blue-200 flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <View className="flex-1">
                  <Text className="text-xs font-bold text-brand-navy">
                    Project Invitation: {invProj?.name ?? inv.projectId}
                  </Text>
                  <Text className="text-[11px] text-brand-textSecondary mt-0.5">
                    Assigned permissions:{" "}
                    {[
                      inv.canRecordAttendance ? "Worker Attendance" : null,
                      inv.canUpdateAssignedStages
                        ? "Stage Progress Updates"
                        : null,
                    ]
                      .filter(Boolean)
                      .join(", ") || "View Project Overview"}
                  </Text>
                </View>
                <View className="flex-row items-center gap-2 self-start">
                  <Pressable
                    onPress={() => declineInvitation(inv.id)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-red-200"
                  >
                    <Text className="text-xs font-bold text-red-600">
                      Decline
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => acceptInvitation(inv.id)}
                    className="px-4 py-2 rounded-xl bg-brand-blue"
                  >
                    <Text className="text-xs font-bold text-white">
                      Accept Invitation
                    </Text>
                  </Pressable>
                </View>
              </View>
            );
          })}

          {!currentProject ? (
            <View className="bg-white rounded-2xl border border-brand-border p-6 sm:p-8 items-center justify-center my-4">
              <View className="w-12 h-12 rounded-2xl bg-brand-blueLight items-center justify-center mb-3">
                <Ionicons name="home-outline" size={24} color="#1E64FF" />
              </View>
              <Text className="text-lg font-bold text-brand-navy text-center">
                No Projects Yet
              </Text>
              <Text className="text-xs text-brand-textMuted text-center max-w-[340px] mt-1 mb-5">
                Create your first construction or renovation project to start
                managing budgets, schedules, and workers.
              </Text>
              <Pressable
                onPress={() => setCreateModalOpen(true)}
                className="px-5 py-3 rounded-xl bg-brand-blue"
              >
                <Text className="text-xs font-bold text-white">
                  + Create Project
                </Text>
              </Pressable>
            </View>
          ) : (
            children
          )}
        </ScrollView>
      </View>

      <CreateProjectModal
        visible={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
      <InviteCrewModal
        visible={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
      />
    </SafeAreaView>
  );
}