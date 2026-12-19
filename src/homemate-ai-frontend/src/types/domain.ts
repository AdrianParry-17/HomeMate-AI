export type AccountRolePreference = "owner" | "crew_leader";
export type ProjectStatus = "active" | "completed";
export type MembershipStatus = "invited" | "active" | "declined" | "revoked";
export type StageStatus = "not_started" | "in_progress" | "completed";
export type ChatRole = "user" | "assistant";
export type AiMockMode = "normal" | "slow_19s" | "timeout_21s" | "service_error";
// "live" calls the real ask-assistant Edge Function; the others are local mocks for testing.
export type AiResponseMode = "live" | AiMockMode;
export type AiErrorCode =
  | "TIMEOUT"
  | "SERVICE_ERROR"
  | "UNAUTHORIZED"
  | "VALIDATION";

export interface UserProfile {
  id: string;
  email: string;
  phone?: string;
  fullName: string;
  password?: string; // Only used by the old local mock; Supabase Auth keeps passwords
  emailVerified: boolean;
  defaultRole: AccountRolePreference;
}

export interface BudgetCategory {
  id: string;
  projectId: string;
  name: string; // 4 defaults (Rough Construction, Finishing, Labour, Contingency) + owner-added
  plannedAmount: number; // VND nguyên >= 0
}

export interface Expense {
  id: string;
  projectId: string;
  categoryId: string;
  stageId?: string;
  itemName: string;
  quantity: number;
  unit: string;
  unitPrice: number; // VND nguyên > 0
  lineTotal: number; // VND nguyên = round(quantity * unitPrice)
  transactionDate: string; // YYYY-MM-DD
  note?: string;
  createdAt?: string;
}

export interface StageSummary {
  id: string;
  name: string;
  sequenceOrder: number;
  status: StageStatus;
  plannedStartDate?: string; // YYYY-MM-DD
  plannedEndDate?: string; // YYYY-MM-DD
  actualStartDate?: string; // YYYY-MM-DD
  actualEndDate?: string; // YYYY-MM-DD
  progressNote?: string;
}

export interface StageDraft {
  tempId: string;
  name: string;
  sequenceOrder: number;
  plannedStartDate: string; // YYYY-MM-DD
  plannedEndDate: string; // YYYY-MM-DD
  keyTasks: string[]; // Chỉ hiển thị khi duyệt nháp, không lưu vào lịch chính (H9)
}

export interface AiStagePlanInput {
  projectType: "new_build" | "renovation";
  floorCount?: number;
  floorAreaM2?: number;
  startDate: string;
  milestonesNote?: string;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  projectType: "new_build" | "renovation";
  floorCount?: number; // 1..20 (Table 3.1 PA4)
  floorAreaM2?: number; // > 0..999,999.99 (Table 3.1 PA4)
  startDate: string; // YYYY-MM-DD
  status: ProjectStatus;
  totalPlannedBudget: number; // VND
  categories: BudgetCategory[];
  expenses?: Expense[];
  stages: StageSummary[];
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId?: string;
  invitedEmail: string;
  invitedName: string;
  status: MembershipStatus;
  canRecordAttendance: boolean; // Quyền độc lập 1 (BR-03)
  canUpdateAssignedStages: boolean; // Quyền độc lập 2 (BR-03)
  assignedStageIds: string[]; // Các giai đoạn được giao nếu có quyền stage
  invitedAt: string;
}

export interface AiChatMessage {
  id: string;
  projectId: string;
  role: ChatRole;
  content: string;
  disclaimer?: string; // Bắt buộc có với phản hồi từ AI (BR-12, NFR-08)
  isRefusal?: boolean;
  missingRecords?: string[];
  createdAt: string;
}

export interface SanitizedProjectContext {
  projectId: string;
  projectName: string;
  projectType: "new_build" | "renovation";
  floorCount?: number;
  floorAreaM2?: number;
  startDate: string;
  totalPlannedBudget: number;
  categories: Array<{ name: string; plannedAmount: number }>;
  stages: Array<{
    sequenceOrder: number;
    name: string;
    status: StageStatus;
    plannedStartDate?: string;
    plannedEndDate?: string;
  }>;
  missingRecords: string[];
}

export interface AiAskRequest {
  projectId: string;
  question: string;
  history: Array<{ role: ChatRole; content: string }>; // Giới hạn tối đa 6 lượt gần nhất (ADR-004)
  contextSummary: SanitizedProjectContext;
}

export interface AiAskResponse {
  answer: string;
  disclaimer: string;
  isRefusal?: boolean;
  missingRecords?: string[];
}

export type WorkspaceTab =
  | "dashboard"
  | "expenses"
  | "schedule"
  | "attendance"
  | "assistant";

export interface EffectiveProjectAccess {
  ruleCode: "R1" | "R2" | "R3" | "R4" | "R5" | "R6" | "R7";
  isOwner: boolean;
  isMember: boolean;
  canReadWriteFinancialsAndAI: boolean; // A1
  canManageStagesAndMembers: boolean; // A2
  canRecordAttendance: boolean; // A3
  canUpdateAssignedStages: boolean; // A4
  canReadProjectHeader: boolean; // A5
  allowedTabs: WorkspaceTab[];
}