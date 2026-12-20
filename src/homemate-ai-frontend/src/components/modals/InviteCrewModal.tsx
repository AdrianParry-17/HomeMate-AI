import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAppStore } from "../../store/useAppStore";
import { ProjectMember } from "../../types/domain";

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function InviteCrewModal({ visible, onClose }: Props) {
  const {
    currentUser,
    currentProject,
    currentProjectMembers,
    inviteCrewLeader,
    updateMemberPermissions,
    revokeMember,
  } = useAppStore();

  const [invitedEmail, setInvitedEmail] = useState("");
  const [invitedName, setInvitedName] = useState("");
  const [canAttendance, setCanAttendance] = useState(true);
  const [canStages, setCanStages] = useState(false);
  const [selectedStageIds, setSelectedStageIds] = useState<string[]>([]);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!currentProject) return null;

  const sortedStages = [...currentProject.stages].sort(
    (a, b) => a.sequenceOrder - b.sequenceOrder
  );

  const handleClose = () => {
    setErrorMsg(null);
    setInfoMsg(null);
    onClose();
  };

  const toggleStage = (stageId: string) => {
    setSelectedStageIds((prev) =>
      prev.includes(stageId)
        ? prev.filter((id) => id !== stageId)
        : [...prev, stageId]
    );
  };

  // Used only when the invitation email was not sent by Supabase: the owner
  // sends the invitation (with the set-up link for a new account) themselves.
  const openGmailCompose = (recipientEmail: string, recipientName: string, inviteLink?: string) => {
    const greetingName = recipientName.trim() || "Crew Leader";
    const ownerName = currentUser?.fullName || "Household Owner";
    const subject = encodeURIComponent(
      `[HomeMate AI] Project Invitation: ${currentProject.name}`
    );
    const howToJoin = inviteLink
      ? `Open this link to set up your account and join the project:\n${inviteLink}`
      : `Please sign in with ${recipientEmail} to accept or decline this invitation.`;
    const body = encodeURIComponent(
      `Hello ${greetingName},\n\n${ownerName} has invited you to join "${currentProject.name}" as a Crew Leader on HomeMate AI.\n\n${howToJoin}\n\nBest regards,\nHomeMate AI`
    );

    const gmailWebUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
      recipientEmail
    )}&su=${subject}&body=${body}`;

    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(gmailWebUrl, "_blank", "noopener,noreferrer");
    } else {
      Linking.openURL(gmailWebUrl).catch(() => {
        Linking.openURL(
          `mailto:${recipientEmail}?subject=${subject}&body=${body}`
        ).catch(() => {});
      });
    }
  };

  const handleInvite = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const targetEmail = invitedEmail.trim().toLowerCase();
    const targetName = invitedName.trim();

    const res = await inviteCrewLeader({
      invitedEmail: targetEmail,
      invitedName: targetName,
      canRecordAttendance: canAttendance,
      canUpdateAssignedStages: canStages,
      assignedStageIds: selectedStageIds,
    });

    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to send invitation.");
      return;
    }

    if (!res.emailSent) openGmailCompose(targetEmail, targetName, res.inviteLink);
    setInfoMsg(res.info ?? `Invitation sent to ${targetEmail}.`);
    setInvitedEmail("");
    setInvitedName("");
    setSelectedStageIds([]);
  };

  const handleToggleMemberAttendance = async (member: ProjectMember) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setUpdatingMemberId(member.id);
    const res = await updateMemberPermissions(member.id, {
      canRecordAttendance: !member.canRecordAttendance,
      canUpdateAssignedStages: member.canUpdateAssignedStages,
      assignedStageIds: member.assignedStageIds,
    });
    setUpdatingMemberId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to update permissions.");
    }
  };

  const handleToggleMemberStages = async (member: ProjectMember) => {
    setErrorMsg(null);
    setInfoMsg(null);
    const nextCanStages = !member.canUpdateAssignedStages;
    setUpdatingMemberId(member.id);
    const res = await updateMemberPermissions(member.id, {
      canRecordAttendance: member.canRecordAttendance,
      canUpdateAssignedStages: nextCanStages,
      assignedStageIds: nextCanStages ? member.assignedStageIds : [],
    });
    setUpdatingMemberId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to update permissions.");
    }
  };

  const handleToggleMemberStageAssignment = async (
    member: ProjectMember,
    stageId: string
  ) => {
    setErrorMsg(null);
    setInfoMsg(null);
    const alreadyAssigned = member.assignedStageIds.includes(stageId);
    const nextStageIds = alreadyAssigned
      ? member.assignedStageIds.filter((id) => id !== stageId)
      : [...member.assignedStageIds, stageId];

    setUpdatingMemberId(member.id);
    const res = await updateMemberPermissions(member.id, {
      canRecordAttendance: member.canRecordAttendance,
      canUpdateAssignedStages: member.canUpdateAssignedStages,
      assignedStageIds: nextStageIds,
    });
    setUpdatingMemberId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to update assigned stages.");
    }
  };

  const handleRevokeMember = async (memberId: string) => {
    setErrorMsg(null);
    setInfoMsg(null);
    setUpdatingMemberId(memberId);
    const res = await revokeMember(memberId);
    setUpdatingMemberId(null);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Failed to revoke crew leader access.");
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
        <View className="bg-white rounded-2xl border border-brand-border w-full max-w-[540px] max-h-[90%] overflow-hidden shadow-xl">
          <View className="px-4 sm:px-6 py-4 border-b border-brand-border flex-row items-center justify-between">
            <View className="flex-1 pr-2">
              <Text className="text-base font-bold text-brand-navy">
                Crew Leaders & Permissions
              </Text>
              <Text className="text-xs text-brand-textMuted mt-0.5">
                Project: {currentProject.name}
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
            <View className="gap-5 pb-2">
              {errorMsg && (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200">
                  <Text className="text-xs font-semibold text-red-700">
                    {errorMsg}
                  </Text>
                </View>
              )}

              {infoMsg && (
                <View className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <Text className="text-xs font-semibold text-emerald-800">
                    {infoMsg}
                  </Text>
                </View>
              )}

              <View className="p-4 rounded-xl bg-slate-50 border border-brand-border gap-3">
                <Text className="text-xs font-bold text-brand-navy uppercase tracking-wider">
                  Invite Crew Leader
                </Text>

                <View className="flex-col sm:flex-row gap-2.5">
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold text-brand-textMuted mb-1">
                      CREW LEADER EMAIL *
                    </Text>
                    <TextInput
                      value={invitedEmail}
                      onChangeText={setInvitedEmail}
                      placeholder="crew2@test.local"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      className="px-3 py-2 rounded-lg border border-brand-border bg-white text-xs text-brand-navy"
                    />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold text-brand-textMuted mb-1">
                      FULL NAME
                    </Text>
                    <TextInput
                      value={invitedName}
                      onChangeText={setInvitedName}
                      placeholder="Trần Quốc Bảo"
                      className="px-3 py-2 rounded-lg border border-brand-border bg-white text-xs text-brand-navy"
                    />
                  </View>
                </View>

                <View className="gap-2 pt-1">
                  <View className="flex-row items-center justify-between bg-white p-2.5 rounded-lg border border-brand-border">
                    <View className="flex-1 pr-2">
                      <Text className="text-xs font-bold text-brand-navy">
                        Record Worker Attendance
                      </Text>
                      <Text className="text-[11px] text-brand-textMuted">
                        Log daily and hourly attendance without viewing wage
                        rates
                      </Text>
                    </View>
                    <Switch
                      value={canAttendance}
                      onValueChange={setCanAttendance}
                      trackColor={{ false: "#CBD5E1", true: "#1E64FF" }}
                    />
                  </View>

                  <View className="flex-row items-center justify-between bg-white p-2.5 rounded-lg border border-brand-border">
                    <View className="flex-1 pr-2">
                      <Text className="text-xs font-bold text-brand-navy">
                        Update Assigned Stages
                      </Text>
                      <Text className="text-[11px] text-brand-textMuted">
                        Update status and progress notes on assigned stages
                      </Text>
                    </View>
                    <Switch
                      value={canStages}
                      onValueChange={setCanStages}
                      trackColor={{ false: "#CBD5E1", true: "#1E64FF" }}
                    />
                  </View>
                </View>

                {canStages && sortedStages.length > 0 && (
                  <View className="pt-1">
                    <Text className="text-[11px] font-bold text-brand-textMuted mb-1.5">
                      ASSIGNED STAGES:
                    </Text>
                    <View className="flex-row flex-wrap gap-1.5">
                      {sortedStages.map((st) => {
                        const active = selectedStageIds.includes(st.id);
                        return (
                          <Pressable
                            key={st.id}
                            onPress={() => toggleStage(st.id)}
                            className={`px-2.5 py-1 rounded-lg border ${
                              active
                                ? "bg-brand-blueLight border-brand-blue"
                                : "bg-white border-brand-border"
                            }`}
                          >
                            <Text
                              className={`text-[11px] font-semibold ${
                                active
                                  ? "text-brand-blue"
                                  : "text-brand-textSecondary"
                              }`}
                            >
                              {st.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                )}

                <Pressable
                  onPress={handleInvite}
                  className="w-full py-2.5 rounded-xl bg-brand-blue items-center mt-1"
                >
                  <Text className="text-xs font-bold text-white">
                    + Send Invitation
                  </Text>
                </Pressable>
              </View>

              <View className="gap-2.5">
                <Text className="text-xs font-bold text-brand-navy uppercase tracking-wider">
                  Project Crew Leaders ({currentProjectMembers.length})
                </Text>

                {currentProjectMembers.length === 0 ? (
                  <Text className="text-xs text-brand-textMuted py-3">
                    No crew leaders assigned to this project yet.
                  </Text>
                ) : (
                  currentProjectMembers.map((member) => {
                    const isAccepted = member.status === "active";
                    const isDeclined = member.status === "declined";
                    const isUpdating = updatingMemberId === member.id;

                    const badgeContainerClass = isAccepted
                      ? "bg-emerald-50 border-emerald-200"
                      : isDeclined
                      ? "bg-red-50 border-red-200"
                      : "bg-amber-50 border-amber-200";

                    const badgeTextClass = isAccepted
                      ? "text-emerald-800"
                      : isDeclined
                      ? "text-red-700"
                      : "text-amber-800";

                    const badgeLabel = isAccepted
                      ? "ACTIVE"
                      : isDeclined
                      ? "DECLINED"
                      : "PENDING ACCEPTANCE";

                    return (
                      <View
                        key={member.id}
                        className="p-3.5 rounded-xl border border-brand-border bg-white gap-2"
                      >
                        <View className="flex-row items-center justify-between gap-2">
                          <View className="flex-1">
                            <Text className="text-xs font-bold text-brand-navy">
                              {member.invitedName}
                            </Text>
                            <Text className="text-[11px] text-brand-textMuted">
                              {member.invitedEmail}
                            </Text>
                          </View>
                          <View
                            className={`px-2.5 py-0.5 rounded-md border ${badgeContainerClass}`}
                          >
                            <Text
                              className={`text-[10px] font-bold uppercase tracking-wide ${badgeTextClass}`}
                            >
                              {badgeLabel}
                            </Text>
                          </View>
                        </View>

                        <View className="flex-row flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          {!isDeclined ? (
                            <View className="flex-row gap-1.5">
                              <Pressable
                                disabled={isUpdating}
                                onPress={() =>
                                  handleToggleMemberAttendance(member)
                                }
                                className={`px-2 py-1 rounded border ${
                                  member.canRecordAttendance
                                    ? "bg-blue-50 border-blue-200"
                                    : "bg-slate-100 border-slate-200"
                                } ${isUpdating ? "opacity-60" : ""}`}
                              >
                                <Text
                                  className={`text-[10px] font-bold ${
                                    member.canRecordAttendance
                                      ? "text-brand-blue"
                                      : "text-brand-textMuted"
                                  }`}
                                >
                                  Attendance:{" "}
                                  {member.canRecordAttendance ? "ON" : "OFF"}
                                </Text>
                              </Pressable>

                              <Pressable
                                disabled={isUpdating}
                                onPress={() => handleToggleMemberStages(member)}
                                className={`px-2 py-1 rounded border ${
                                  member.canUpdateAssignedStages
                                    ? "bg-blue-50 border-blue-200"
                                    : "bg-slate-100 border-slate-200"
                                } ${isUpdating ? "opacity-60" : ""}`}
                              >
                                <Text
                                  className={`text-[10px] font-bold ${
                                    member.canUpdateAssignedStages
                                      ? "text-brand-blue"
                                      : "text-brand-textMuted"
                                  }`}
                                >
                                  Stages:{" "}
                                  {member.canUpdateAssignedStages ? "ON" : "OFF"}
                                </Text>
                              </Pressable>
                            </View>
                          ) : (
                            <Text className="text-[11px] text-red-600">
                              Crew leader declined this invitation
                            </Text>
                          )}

                          <Pressable
                            disabled={isUpdating}
                            onPress={() => handleRevokeMember(member.id)}
                            className={`px-2.5 py-1 rounded bg-red-50 border border-red-200 ${
                              isUpdating ? "opacity-60" : ""
                            }`}
                          >
                            <Text className="text-[10px] font-bold text-red-700">
                              Revoke
                            </Text>
                          </Pressable>
                        </View>

                        {!isDeclined &&
                          member.canUpdateAssignedStages &&
                          sortedStages.length > 0 && (
                            <View className="pt-2 border-t border-slate-100">
                              <Text className="text-[10px] font-bold text-brand-textMuted mb-1.5">
                                ASSIGNED STAGES:
                              </Text>
                              <View className="flex-row flex-wrap gap-1.5">
                                {sortedStages.map((st) => {
                                  const assigned =
                                    member.assignedStageIds.includes(st.id);
                                  return (
                                    <Pressable
                                      key={st.id}
                                      disabled={isUpdating}
                                      onPress={() =>
                                        handleToggleMemberStageAssignment(
                                          member,
                                          st.id
                                        )
                                      }
                                      className={`px-2 py-1 rounded-lg border ${
                                        assigned
                                          ? "bg-brand-blueLight border-brand-blue"
                                          : "bg-white border-brand-border"
                                      } ${isUpdating ? "opacity-60" : ""}`}
                                    >
                                      <Text
                                        className={`text-[10px] font-semibold ${
                                          assigned
                                            ? "text-brand-blue"
                                            : "text-brand-textSecondary"
                                        }`}
                                      >
                                        {st.name}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                              {member.assignedStageIds.length === 0 && (
                                <Text className="text-[10px] text-amber-700 mt-1">
                                  No stages assigned yet — tap stage(s) above to
                                  assign.
                                </Text>
                              )}
                            </View>
                          )}
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}