import {
  EffectiveProjectAccess,
  Project,
  ProjectMember,
  UserProfile,
  WorkspaceTab,
} from "../types/domain";

export function resolveProjectAccess(
  user: UserProfile | null,
  project: Project | null,
  memberships: ProjectMember[]
): EffectiveProjectAccess {
  // R7: Chưa đăng nhập
  if (!user) {
    return {
      ruleCode: "R7",
      isOwner: false,
      isMember: false,
      canReadWriteFinancialsAndAI: false,
      canManageStagesAndMembers: false,
      canRecordAttendance: false,
      canUpdateAssignedStages: false,
      canReadProjectHeader: false,
      allowedTabs: [],
    };
  }

  if (!project) {
    return {
      ruleCode: "R6",
      isOwner: false,
      isMember: false,
      canReadWriteFinancialsAndAI: false,
      canManageStagesAndMembers: false,
      canRecordAttendance: false,
      canUpdateAssignedStages: false,
      canReadProjectHeader: false,
      allowedTabs: ["dashboard"],
    };
  }

  // R1: Chủ nhà (Project Owner)
  if (project.ownerId === user.id) {
    return {
      ruleCode: "R1",
      isOwner: true,
      isMember: true,
      canReadWriteFinancialsAndAI: true,
      canManageStagesAndMembers: true,
      canRecordAttendance: true,
      canUpdateAssignedStages: true,
      canReadProjectHeader: true,
      allowedTabs: [
        "dashboard",
        "expenses",
        "schedule",
        "attendance",
        "assistant",
      ],
    };
  }

  // Tìm membership active của Crew Leader trong dự án hiện tại
  const activeMembership = memberships.find(
    (m) =>
      m.projectId === project.id &&
      m.status === "active" &&
      (m.userId === user.id ||
        m.invitedEmail.toLowerCase() === user.email.toLowerCase())
  );

  // R6: Không phải thành viên, hoặc đang trạng thái invited / revoked
  if (!activeMembership) {
    return {
      ruleCode: "R6",
      isOwner: false,
      isMember: false,
      canReadWriteFinancialsAndAI: false,
      canManageStagesAndMembers: false,
      canRecordAttendance: false,
      canUpdateAssignedStages: false,
      canReadProjectHeader: false,
      allowedTabs: [],
    };
  }

  const { canRecordAttendance, canUpdateAssignedStages } = activeMembership;
  const tabs: WorkspaceTab[] = ["dashboard"];
  if (canUpdateAssignedStages) tabs.push("schedule");
  if (canRecordAttendance) tabs.push("attendance");

  // R2: Crew leader có cả 2 quyền
  if (canRecordAttendance && canUpdateAssignedStages) {
    return {
      ruleCode: "R2",
      isOwner: false,
      isMember: true,
      canReadWriteFinancialsAndAI: false,
      canManageStagesAndMembers: false,
      canRecordAttendance: true,
      canUpdateAssignedStages: true,
      canReadProjectHeader: true,
      allowedTabs: tabs,
    };
  }

  // R3: Crew leader chỉ có quyền chấm công
  if (canRecordAttendance && !canUpdateAssignedStages) {
    return {
      ruleCode: "R3",
      isOwner: false,
      isMember: true,
      canReadWriteFinancialsAndAI: false,
      canManageStagesAndMembers: false,
      canRecordAttendance: true,
      canUpdateAssignedStages: false,
      canReadProjectHeader: true,
      allowedTabs: tabs,
    };
  }

  // R4: Crew leader chỉ có quyền cập nhật giai đoạn được giao
  if (!canRecordAttendance && canUpdateAssignedStages) {
    return {
      ruleCode: "R4",
      isOwner: false,
      isMember: true,
      canReadWriteFinancialsAndAI: false,
      canManageStagesAndMembers: false,
      canRecordAttendance: false,
      canUpdateAssignedStages: true,
      canReadProjectHeader: true,
      allowedTabs: tabs,
    };
  }

  // R5: Thành viên active nhưng chưa được cấp quyền nào
  return {
    ruleCode: "R5",
    isOwner: false,
    isMember: true,
    canReadWriteFinancialsAndAI: false,
    canManageStagesAndMembers: false,
    canRecordAttendance: false,
    canUpdateAssignedStages: false,
    canReadProjectHeader: true,
    allowedTabs: ["dashboard"],
  };
}