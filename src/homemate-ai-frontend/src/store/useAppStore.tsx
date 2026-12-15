import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  createDefaultCategories,
  SEED_MEMBERSHIPS,
  SEED_PROJECTS,
  SEED_USERS,
} from "../data/mockSeed";
import {
  AccountRolePreference,
  AiChatMessage,
  EffectiveProjectAccess,
  Project,
  ProjectMember,
  StageDraft,
  StageStatus,
  StageSummary,
  UserProfile,
} from "../types/domain";
import { getTodayHoChiMinhIso, parseFlexibleDateToIso } from "../utils/dates";
import { resolveProjectAccess } from "../utils/permissions";
import {
  canTransitionStageStatus,
  STAGE_NOTE_MAX,
  validateStageFields,
} from "../utils/stageRules";
import { loadPersistedJson, savePersistedJson } from "../utils/storage";

// BR-01 & AC-02: Each Household Owner can manage at most 2 active projects simultaneously
export const MAX_ACTIVE_PROJECTS = 2;

interface ActionResult {
  ok: boolean;
  error?: string;
  info?: string;
}

interface CreateProjectInput {
  name: string;
  projectType: "new_build" | "renovation";
  floorCount?: number;
  floorAreaM2?: number;
  startDate: string;
  totalPlannedBudget: number;
}

interface InviteCrewInput {
  invitedEmail: string;
  invitedName: string;
  canRecordAttendance: boolean;
  canUpdateAssignedStages: boolean;
  assignedStageIds: string[];
}

interface StageEditInput {
  name: string;
  plannedStartDate?: string;
  plannedEndDate?: string;
  actualStartDate?: string;
  actualEndDate?: string;
}

interface StageProgressPatch {
  status: StageStatus;
  actualStartDate?: string;
  actualEndDate?: string;
  progressNote?: string;
}

interface PersistedState {
  users: UserProfile[];
  currentUserId: string | null;
  projects: Project[];
  currentProjectId: string | null;
  memberships: ProjectMember[];
  chatMessagesByProject?: Record<string, AiChatMessage[]>;
}

interface AppContextValue {
  users: UserProfile[];
  currentUser: UserProfile | null;
  projects: Project[];
  accessibleProjects: Project[];
  currentProject: Project | null;
  memberships: ProjectMember[];
  currentProjectMembers: ProjectMember[];
  pendingInvitationsForUser: ProjectMember[];
  visibleScheduleStages: StageSummary[];
  currentProjectChatMessages: AiChatMessage[];
  access: EffectiveProjectAccess;

  signIn: (
    identifier: string,
    password: string,
    preferredRoleContext?: AccountRolePreference
  ) => ActionResult;
  signUp: (params: {
    fullName: string;
    email: string;
    password: string;
    role: AccountRolePreference;
  }) => ActionResult & { pendingVerificationEmail?: string };
  verifyEmail: (email: string) => ActionResult;
  resetPassword: (email: string, newPassword: string) => ActionResult;
  signOut: () => void;

  selectProject: (projectId: string) => ActionResult;
  createProject: (input: CreateProjectInput) => ActionResult;
  markProjectCompleted: (projectId: string) => ActionResult;
  deleteProject: (projectId: string) => ActionResult;

  inviteCrewLeader: (input: InviteCrewInput) => ActionResult;
  acceptInvitation: (membershipId: string) => ActionResult;
  declineInvitation: (membershipId: string) => ActionResult;
  updateMemberPermissions: (
    membershipId: string,
    patch: {
      canRecordAttendance: boolean;
      canUpdateAssignedStages: boolean;
      assignedStageIds: string[];
    }
  ) => ActionResult;
  revokeMember: (membershipId: string) => ActionResult;

  // F02: Stage planning & progress
  confirmStageDraft: (
    drafts: StageDraft[],
    mode?: "replace" | "append"
  ) => ActionResult;
  addStage: (input: StageEditInput) => ActionResult;
  updateStage: (stageId: string, input: StageEditInput) => ActionResult;
  deleteStage: (stageId: string) => ActionResult;
  moveStage: (stageId: string, direction: "up" | "down") => ActionResult;
  updateStageProgress: (
    stageId: string,
    patch: StageProgressPatch
  ) => ActionResult;

  // F04: AI Assistant chat messages scoped per project
  appendProjectChatMessages: (
    projectId: string,
    newMessages: AiChatMessage[]
  ) => void;
  clearProjectChat: (projectId: string) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const initialPersisted = useMemo(() => loadPersistedJson<PersistedState>(), []);

  const [users, setUsers] = useState<UserProfile[]>(
    initialPersisted?.users?.length ? initialPersisted.users : SEED_USERS
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(
    initialPersisted?.currentUserId ?? null
  );
  const [projects, setProjects] = useState<Project[]>(
    initialPersisted?.projects?.length
      ? initialPersisted.projects
      : SEED_PROJECTS
  );
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(
    initialPersisted?.currentProjectId ?? null
  );
  const [memberships, setMemberships] = useState<ProjectMember[]>(
    initialPersisted?.memberships?.length
      ? initialPersisted.memberships
      : SEED_MEMBERSHIPS
  );
  const [chatMessagesByProject, setChatMessagesByProject] = useState<
    Record<string, AiChatMessage[]>
  >(initialPersisted?.chatMessagesByProject ?? {});

  useEffect(() => {
    savePersistedJson<PersistedState>({
      users,
      currentUserId,
      projects,
      currentProjectId,
      memberships,
      chatMessagesByProject,
    });
  }, [
    users,
    currentUserId,
    projects,
    currentProjectId,
    memberships,
    chatMessagesByProject,
  ]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? null,
    [users, currentUserId]
  );

  const accessibleProjects = useMemo(() => {
    if (!currentUser) return [];
    return projects.filter((proj) => {
      if (proj.ownerId === currentUser.id) return true;
      return memberships.some(
        (m) =>
          m.projectId === proj.id &&
          m.status === "active" &&
          (m.userId === currentUser.id ||
            m.invitedEmail.toLowerCase() === currentUser.email.toLowerCase())
      );
    });
  }, [currentUser, projects, memberships]);

  const currentProject = useMemo(() => {
    if (!currentUser || accessibleProjects.length === 0) return null;
    const found = accessibleProjects.find((p) => p.id === currentProjectId);
    return found ?? accessibleProjects[0];
  }, [currentUser, accessibleProjects, currentProjectId]);

  const currentProjectMembers = useMemo(() => {
    if (!currentProject) return [];
    return memberships.filter(
      (m) => m.projectId === currentProject.id && m.status !== "revoked"
    );
  }, [currentProject, memberships]);

  const pendingInvitationsForUser = useMemo(() => {
    if (!currentUser) return [];
    return memberships.filter(
      (m) =>
        m.status === "invited" &&
        m.invitedEmail.toLowerCase() === currentUser.email.toLowerCase()
    );
  }, [currentUser, memberships]);

  const access = useMemo(
    () => resolveProjectAccess(currentUser, currentProject, memberships),
    [currentUser, currentProject, memberships]
  );

  const activeCrewMembership = useMemo(() => {
    if (!currentUser || !currentProject || access.isOwner) return null;
    return (
      memberships.find(
        (m) =>
          m.projectId === currentProject.id &&
          m.status === "active" &&
          (m.userId === currentUser.id ||
            m.invitedEmail.toLowerCase() === currentUser.email.toLowerCase())
      ) ?? null
    );
  }, [currentUser, currentProject, memberships, access.isOwner]);

  const visibleScheduleStages = useMemo(() => {
    if (!currentProject) return [];
    const sorted = [...currentProject.stages].sort(
      (a, b) => a.sequenceOrder - b.sequenceOrder
    );
    if (access.isOwner) return sorted;
    if (!access.canUpdateAssignedStages || !activeCrewMembership) return [];
    return sorted.filter((st) =>
      activeCrewMembership.assignedStageIds.includes(st.id)
    );
  }, [currentProject, access, activeCrewMembership]);

  const currentProjectChatMessages = useMemo(() => {
    if (!currentProject || !access.canReadWriteFinancialsAndAI) return [];
    return chatMessagesByProject[currentProject.id] ?? [];
  }, [currentProject, access.canReadWriteFinancialsAndAI, chatMessagesByProject]);

  const signIn = (
    identifier: string,
    password: string,
    preferredRoleContext?: AccountRolePreference
  ): ActionResult => {
    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId || !password) {
      return {
        ok: false,
        error: "Please enter your email or phone and password.",
      };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneDigits = cleanId.replace(/\s+/g, "");
    const phoneRegex = /^\+?\d{9,12}$/;
    if (!emailRegex.test(cleanId) && !phoneRegex.test(phoneDigits)) {
      return {
        ok: false,
        error: "Please enter a valid email address or phone number.",
      };
    }

    const matchedUser = users.find(
      (u) =>
        u.email.toLowerCase() === cleanId ||
        (u.phone && u.phone.replace(/\s+/g, "") === phoneDigits)
    );

    if (!matchedUser || matchedUser.password !== password) {
      return {
        ok: false,
        error:
          "Invalid credentials. Please check your email/phone and password.",
      };
    }

    if (!matchedUser.emailVerified) {
      return {
        ok: false,
        error: "Please verify your email address before signing in.",
      };
    }

    setCurrentUserId(matchedUser.id);
    const userProjects = projects.filter(
      (p) =>
        p.ownerId === matchedUser.id ||
        memberships.some(
          (m) =>
            m.projectId === p.id &&
            m.status === "active" &&
            (m.userId === matchedUser.id ||
              m.invitedEmail.toLowerCase() === matchedUser.email.toLowerCase())
        )
    );

    let initialProject = userProjects[0] ?? null;
    if (preferredRoleContext === "crew_leader") {
      const crewProj = userProjects.find((p) => p.ownerId !== matchedUser.id);
      if (crewProj) initialProject = crewProj;
    } else if (preferredRoleContext === "owner") {
      const ownedProj = userProjects.find((p) => p.ownerId === matchedUser.id);
      if (ownedProj) initialProject = ownedProj;
    }

    setCurrentProjectId(initialProject?.id ?? null);
    return { ok: true };
  };

  const signUp = (params: {
    fullName: string;
    email: string;
    password: string;
    role: AccountRolePreference;
  }): ActionResult & { pendingVerificationEmail?: string } => {
    const name = params.fullName.trim();
    const email = params.email.trim().toLowerCase();
    const password = params.password;

    if (name.length < 2) {
      return {
        ok: false,
        error: "Please enter your full name (at least 2 characters).",
      };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    if (password.length < 8) {
      return {
        ok: false,
        error: "Password must be at least 8 characters long.",
      };
    }
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, error: "This email address is already registered." };
    }

    const newUser: UserProfile = {
      id: `user-${Date.now()}`,
      email,
      fullName: name,
      password,
      emailVerified: false,
      defaultRole: params.role,
    };

    setUsers((prev) => [...prev, newUser]);
    return {
      ok: true,
      pendingVerificationEmail: email,
      info: `Verification link sent to ${email}.`,
    };
  };

  const verifyEmail = (email: string): ActionResult => {
    const cleanEmail = email.trim().toLowerCase();
    const exists = users.some((u) => u.email.toLowerCase() === cleanEmail);
    if (!exists) {
      return { ok: false, error: "Account not found." };
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.email.toLowerCase() === cleanEmail ? { ...u, emailVerified: true } : u
      )
    );
    return {
      ok: true,
      info: "Email verified successfully. You can sign in now.",
    };
  };

  const resetPassword = (email: string, newPassword: string): ActionResult => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { ok: false, error: "Please enter your registered email address." };
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      return { ok: false, error: "No account found with that email address." };
    }
    if (newPassword.length < 8) {
      return { ok: false, error: "New password must be at least 8 characters." };
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id
          ? { ...u, password: newPassword, emailVerified: true }
          : u
      )
    );
    return {
      ok: true,
      info: "Password updated successfully. Please sign in with your new password.",
    };
  };

  const signOut = () => {
    setCurrentUserId(null);
    setCurrentProjectId(null);
  };

  const selectProject = (projectId: string): ActionResult => {
    const allowed = accessibleProjects.some((p) => p.id === projectId);
    if (!allowed) {
      return {
        ok: false,
        error: "You do not have access to this project.",
      };
    }
    setCurrentProjectId(projectId);
    return { ok: true };
  };

  const createProject = (input: CreateProjectInput): ActionResult => {
    if (!currentUser) {
      return { ok: false, error: "Please sign in to create a project." };
    }

    const activeOwnedCount = projects.filter(
      (p) => p.ownerId === currentUser.id && p.status === "active"
    ).length;

    if (activeOwnedCount >= MAX_ACTIVE_PROJECTS) {
      return {
        ok: false,
        error: `Active project limit reached: You can manage up to ${MAX_ACTIVE_PROJECTS} active projects at a time. Complete or delete an existing project first.`,
      };
    }

    const trimmedName = input.name.trim();
    if (trimmedName.length < 1 || trimmedName.length > 120) {
      return {
        ok: false,
        error: "Project name must be between 1 and 120 characters.",
      };
    }

    if (
      input.floorCount !== undefined &&
      (!Number.isInteger(input.floorCount) ||
        input.floorCount < 1 ||
        input.floorCount > 20)
    ) {
      return {
        ok: false,
        error: "Number of floors must be an integer between 1 and 20.",
      };
    }

    if (
      input.floorAreaM2 !== undefined &&
      (Number.isNaN(input.floorAreaM2) ||
        input.floorAreaM2 <= 0 ||
        input.floorAreaM2 > 999999.99)
    ) {
      return {
        ok: false,
        error: "Floor area must be greater than 0 and up to 999,999.99 m².",
      };
    }

    const cleanStartDate = (input.startDate || "2026-12-15").trim();
    if (!isValidIsoDate(cleanStartDate)) {
      return {
        ok: false,
        error: "Start date must be a valid date in YYYY-MM-DD format.",
      };
    }

    if (
      !Number.isInteger(input.totalPlannedBudget) ||
      input.totalPlannedBudget <= 0
    ) {
      return {
        ok: false,
        error: "Planned budget must be a valid positive VND amount.",
      };
    }

    const newId = `P-${Date.now()}`;
    const newProject: Project = {
      id: newId,
      ownerId: currentUser.id,
      name: trimmedName,
      projectType: input.projectType,
      floorCount: input.floorCount,
      floorAreaM2: input.floorAreaM2,
      startDate: cleanStartDate,
      status: "active",
      totalPlannedBudget: input.totalPlannedBudget,
      categories: createDefaultCategories(newId),
      stages: [],
    };

    setProjects((prev) => [...prev, newProject]);
    setCurrentProjectId(newId);
    return { ok: true, info: `Project "${trimmedName}" created.` };
  };

  const markProjectCompleted = (projectId: string): ActionResult => {
    if (!currentUser) return { ok: false, error: "Not signed in." };
    const target = projects.find((p) => p.id === projectId);
    if (!target || target.ownerId !== currentUser.id) {
      return {
        ok: false,
        error: "Only the project owner can complete this project.",
      };
    }
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, status: "completed" } : p))
    );
    return {
      ok: true,
      info: `Project "${target.name}" marked as completed.`,
    };
  };

  const deleteProject = (projectId: string): ActionResult => {
    if (!currentUser) return { ok: false, error: "Not signed in." };
    const target = projects.find((p) => p.id === projectId);
    if (!target || target.ownerId !== currentUser.id) {
      return {
        ok: false,
        error: "Only the project owner can delete this project.",
      };
    }

    const remainingProjects = projects.filter((p) => p.id !== projectId);
    const remainingMemberships = memberships.filter(
      (m) => m.projectId !== projectId
    );

    setProjects(remainingProjects);
    setMemberships(remainingMemberships);
    setChatMessagesByProject((prev) => {
      const next = { ...prev };
      delete next[projectId];
      return next;
    });

    if (currentProject?.id === projectId) {
      const nextAccessible = remainingProjects.filter(
        (proj) =>
          proj.ownerId === currentUser.id ||
          remainingMemberships.some(
            (m) =>
              m.projectId === proj.id &&
              m.status === "active" &&
              (m.userId === currentUser.id ||
                m.invitedEmail.toLowerCase() ===
                  currentUser.email.toLowerCase())
          )
      );
      setCurrentProjectId(nextAccessible[0]?.id ?? null);
    }

    return {
      ok: true,
      info: `Project "${target.name}" deleted.`,
    };
  };

  const inviteCrewLeader = (input: InviteCrewInput): ActionResult => {
    if (!currentUser || !currentProject || !access.isOwner) {
      return {
        ok: false,
        error: "Only the project owner can invite crew leaders.",
      };
    }

    const email = input.invitedEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return { ok: false, error: "Please enter a valid email address." };
    }

    if (email === currentUser.email.toLowerCase()) {
      return {
        ok: false,
        error: "You cannot invite yourself as a crew leader.",
      };
    }

    if (
      input.canUpdateAssignedStages &&
      currentProject.stages.length > 0 &&
      input.assignedStageIds.length === 0
    ) {
      return {
        ok: false,
        error:
          "Please select at least one stage to assign, or turn off 'Update Assigned Stages'.",
      };
    }

    const existingActiveOrInvited = memberships.find(
      (m) =>
        m.projectId === currentProject.id &&
        m.invitedEmail.toLowerCase() === email &&
        (m.status === "invited" || m.status === "active")
    );
    if (existingActiveOrInvited) {
      return {
        ok: false,
        error:
          "This crew leader already has a pending invitation or is active on this project.",
      };
    }

    const existingUser = users.find((u) => u.email.toLowerCase() === email);
    const newMembership: ProjectMember = {
      id: `mem-${Date.now()}`,
      projectId: currentProject.id,
      userId: existingUser?.id,
      invitedEmail: email,
      invitedName: input.invitedName.trim() || existingUser?.fullName || email,
      status: "invited",
      canRecordAttendance: input.canRecordAttendance,
      canUpdateAssignedStages: input.canUpdateAssignedStages,
      assignedStageIds: input.canUpdateAssignedStages
        ? input.assignedStageIds
        : [],
      invitedAt: new Date().toISOString().slice(0, 10),
    };

    setMemberships((prev) => [
      ...prev.filter(
        (m) =>
          !(
            m.projectId === currentProject.id &&
            m.invitedEmail.toLowerCase() === email &&
            m.status === "declined"
          )
      ),
      newMembership,
    ]);
    return {
      ok: true,
      info: `Invitation sent to ${email} (Pending Acceptance).`,
    };
  };

  const acceptInvitation = (membershipId: string): ActionResult => {
    const invite = memberships.find((m) => m.id === membershipId);
    if (!invite) return { ok: false, error: "Invitation not found." };

    let linkedUser = users.find(
      (u) => u.email.toLowerCase() === invite.invitedEmail.toLowerCase()
    );
    if (!linkedUser) {
      linkedUser = {
        id: `user-${Date.now()}`,
        email: invite.invitedEmail.toLowerCase(),
        fullName: invite.invitedName,
        password: "Password@123",
        emailVerified: true,
        defaultRole: "crew_leader",
      };
      setUsers((prev) => [...prev, linkedUser!]);
    }

    setMemberships((prev) =>
      prev.map((m) =>
        m.id === membershipId
          ? { ...m, status: "active", userId: linkedUser!.id }
          : m
      )
    );

    if (
      currentUser?.email.toLowerCase() === invite.invitedEmail.toLowerCase()
    ) {
      setCurrentProjectId(invite.projectId);
    }

    return { ok: true };
  };

  const declineInvitation = (membershipId: string): ActionResult => {
    const invite = memberships.find((m) => m.id === membershipId);
    if (!invite) return { ok: false, error: "Invitation not found." };

    setMemberships((prev) =>
      prev.map((m) =>
        m.id === membershipId ? { ...m, status: "declined" } : m
      )
    );
    return { ok: true };
  };

  const updateMemberPermissions = (
    membershipId: string,
    patch: {
      canRecordAttendance: boolean;
      canUpdateAssignedStages: boolean;
      assignedStageIds: string[];
    }
  ): ActionResult => {
    if (!access.isOwner) {
      return { ok: false, error: "Only the owner can modify permissions." };
    }
    setMemberships((prev) =>
      prev.map((m) =>
        m.id === membershipId
          ? {
              ...m,
              canRecordAttendance: patch.canRecordAttendance,
              canUpdateAssignedStages: patch.canUpdateAssignedStages,
              assignedStageIds: patch.canUpdateAssignedStages
                ? patch.assignedStageIds
                : [],
            }
          : m
      )
    );
    return { ok: true };
  };

  const revokeMember = (membershipId: string): ActionResult => {
    if (!access.isOwner) {
      return { ok: false, error: "Only the owner can revoke access." };
    }
    setMemberships((prev) => prev.filter((m) => m.id !== membershipId));
    return { ok: true };
  };

  // ===========================================================================
  // F02: Construction Stage Planning & Progress
  // ===========================================================================

  const confirmStageDraft = (
    drafts: StageDraft[],
    mode: "replace" | "append" = "append"
  ): ActionResult => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return {
        ok: false,
        error: "Only the Household Owner can confirm an AI stage plan.",
      };
    }

    if (drafts.length === 0) {
      return { ok: false, error: "The stage draft cannot be empty." };
    }

    const validatedRows: StageSummary[] = [];
    const baseOrder = mode === "replace" ? 0 : currentProject.stages.length;
    const stamp = Date.now();

    for (let i = 0; i < drafts.length; i++) {
      const d = drafts[i];
      const check = validateStageFields({
        name: d.name,
        plannedStartDate: d.plannedStartDate,
        plannedEndDate: d.plannedEndDate,
      });
      if (!check.ok) {
        return {
          ok: false,
          error: `Draft stage #${i + 1}: ${check.error}`,
        };
      }

      validatedRows.push({
        id: `S-${stamp}-${i + 1}`,
        name: check.data.name,
        sequenceOrder: baseOrder + i + 1,
        status: "not_started",
        plannedStartDate: check.data.plannedStartDate,
        plannedEndDate: check.data.plannedEndDate,
      });
    }

    const nextStages =
      mode === "replace"
        ? validatedRows
        : [...currentProject.stages, ...validatedRows].map((st, idx) => ({
            ...st,
            sequenceOrder: idx + 1,
          }));

    setProjects((prev) =>
      prev.map((p) =>
        p.id === currentProject.id ? { ...p, stages: nextStages } : p
      )
    );

    if (mode === "replace") {
      setMemberships((prev) =>
        prev.map((m) =>
          m.projectId === currentProject.id
            ? { ...m, assignedStageIds: [] }
            : m
        )
      );
    }

    return {
      ok: true,
      info: `Confirmed and saved ${validatedRows.length} construction stages as Not Started.`,
    };
  };

  const addStage = (input: StageEditInput): ActionResult => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return {
        ok: false,
        error: "Only the Household Owner can add stages.",
      };
    }

    const check = validateStageFields(input);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const newStage: StageSummary = {
      id: `S-${Date.now()}`,
      name: check.data.name,
      sequenceOrder: currentProject.stages.length + 1,
      status: "not_started",
      plannedStartDate: check.data.plannedStartDate,
      plannedEndDate: check.data.plannedEndDate,
    };

    setProjects((prev) =>
      prev.map((p) =>
        p.id === currentProject.id
          ? { ...p, stages: [...p.stages, newStage] }
          : p
      )
    );

    return { ok: true, info: `Added stage "${newStage.name}".` };
  };

  const updateStage = (stageId: string, input: StageEditInput): ActionResult => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return {
        ok: false,
        error: "Only the Household Owner can rename or edit stage definitions.",
      };
    }

    const existing = currentProject.stages.find((s) => s.id === stageId);
    if (!existing) {
      return { ok: false, error: "Stage not found." };
    }

    const check = validateStageFields(input);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === currentProject.id
          ? {
              ...p,
              stages: p.stages.map((s) =>
                s.id === stageId
                  ? {
                      ...s,
                      name: check.data.name,
                      plannedStartDate: check.data.plannedStartDate,
                      plannedEndDate: check.data.plannedEndDate,
                      actualStartDate: check.data.actualStartDate,
                      actualEndDate: check.data.actualEndDate,
                    }
                  : s
              ),
            }
          : p
      )
    );

    return { ok: true, info: `Updated stage "${check.data.name}".` };
  };

  const deleteStage = (stageId: string): ActionResult => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return {
        ok: false,
        error: "Only the Household Owner can delete stages.",
      };
    }

    const exists = currentProject.stages.some((s) => s.id === stageId);
    if (!exists) {
      return { ok: false, error: "Stage not found." };
    }

    const remaining = [...currentProject.stages]
      .filter((s) => s.id !== stageId)
      .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
      .map((s, idx) => ({ ...s, sequenceOrder: idx + 1 }));

    setProjects((prev) =>
      prev.map((p) =>
        p.id === currentProject.id ? { ...p, stages: remaining } : p
      )
    );

    setMemberships((prev) =>
      prev.map((m) =>
        m.projectId === currentProject.id
          ? {
              ...m,
              assignedStageIds: m.assignedStageIds.filter(
                (id) => id !== stageId
              ),
            }
          : m
      )
    );

    return { ok: true, info: "Stage deleted." };
  };

  const moveStage = (
    stageId: string,
    direction: "up" | "down"
  ): ActionResult => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return {
        ok: false,
        error: "Only the Household Owner can reorder stages.",
      };
    }

    const sorted = [...currentProject.stages].sort(
      (a, b) => a.sequenceOrder - b.sequenceOrder
    );
    const index = sorted.findIndex((s) => s.id === stageId);
    if (index === -1) {
      return { ok: false, error: "Stage not found." };
    }

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) {
      return { ok: true };
    }

    const reordered = [...sorted];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const normalized = reordered.map((s, idx) => ({
      ...s,
      sequenceOrder: idx + 1,
    }));

    setProjects((prev) =>
      prev.map((p) =>
        p.id === currentProject.id ? { ...p, stages: normalized } : p
      )
    );

    return { ok: true };
  };

  const updateStageProgress = (
    stageId: string,
    patch: StageProgressPatch
  ): ActionResult => {
    if (!currentUser || !currentProject) {
      return { ok: false, error: "Please sign in first." };
    }

    if (!access.isOwner) {
      if (
        !access.canUpdateAssignedStages ||
        !activeCrewMembership ||
        !activeCrewMembership.assignedStageIds.includes(stageId)
      ) {
        return {
          ok: false,
          error: "You do not have permission to update this stage.",
        };
      }
    }

    const stage = currentProject.stages.find((s) => s.id === stageId);
    if (!stage) {
      return { ok: false, error: "Stage not found." };
    }

    const transitionCheck = canTransitionStageStatus(
      stage.status,
      patch.status,
      access.isOwner
    );
    if (!transitionCheck.ok) {
      return { ok: false, error: transitionCheck.error };
    }

    const note = patch.progressNote?.trim();
    if (note && note.length > STAGE_NOTE_MAX) {
      return {
        ok: false,
        error: `Progress note must be at most ${STAGE_NOTE_MAX} characters.`,
      };
    }

    const today = getTodayHoChiMinhIso();
    let nextActualStart = stage.actualStartDate;
    let nextActualEnd = stage.actualEndDate;

    if (patch.actualStartDate !== undefined) {
      if (patch.actualStartDate.trim() === "") {
        nextActualStart = undefined;
      } else {
        const parsed = parseFlexibleDateToIso(patch.actualStartDate);
        if (!parsed) {
          return {
            ok: false,
            error:
              "Actual start date must be a valid date (YYYY-MM-DD or DD/MM/YYYY).",
          };
        }
        nextActualStart = parsed;
      }
    }

    if (patch.actualEndDate !== undefined) {
      if (patch.actualEndDate.trim() === "") {
        nextActualEnd = undefined;
      } else {
        const parsed = parseFlexibleDateToIso(patch.actualEndDate);
        if (!parsed) {
          return {
            ok: false,
            error:
              "Actual end date must be a valid date (YYYY-MM-DD or DD/MM/YYYY).",
          };
        }
        nextActualEnd = parsed;
      }
    }

    if (stage.status === "not_started" && patch.status === "in_progress") {
      nextActualStart = nextActualStart ?? today;
      nextActualEnd = undefined;
    } else if (
      stage.status === "in_progress" &&
      patch.status === "not_started"
    ) {
      nextActualStart = undefined;
      nextActualEnd = undefined;
    } else if (stage.status === "in_progress" && patch.status === "completed") {
      nextActualStart = nextActualStart ?? today;
      nextActualEnd = nextActualEnd ?? today;
    } else if (stage.status === "completed" && patch.status === "in_progress") {
      nextActualEnd = undefined;
    }

    if (
      nextActualStart &&
      nextActualEnd &&
      nextActualEnd < nextActualStart
    ) {
      return {
        ok: false,
        error: "Actual end date cannot be earlier than actual start date.",
      };
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === currentProject.id
          ? {
              ...p,
              stages: p.stages.map((s) =>
                s.id === stageId
                  ? {
                      ...s,
                      status: patch.status,
                      actualStartDate: nextActualStart,
                      actualEndDate: nextActualEnd,
                      progressNote:
                        patch.progressNote !== undefined
                          ? note || undefined
                          : s.progressNote,
                    }
                  : s
              ),
            }
          : p
      )
    );

    return { ok: true, info: `Updated progress for "${stage.name}".` };
  };

  // ===========================================================================
  // F04: AI Assistant Chat State (scoped per project)
  // ===========================================================================

  const appendProjectChatMessages = (
    projectId: string,
    newMessages: AiChatMessage[]
  ) => {
    if (!currentUser || !access.canReadWriteFinancialsAndAI) return;
    setChatMessagesByProject((prev) => ({
      ...prev,
      [projectId]: [...(prev[projectId] ?? []), ...newMessages],
    }));
  };

  const clearProjectChat = (projectId: string) => {
    if (!currentUser || !access.canReadWriteFinancialsAndAI) return;
    setChatMessagesByProject((prev) => ({
      ...prev,
      [projectId]: [],
    }));
  };

  return (
    <AppContext.Provider
      value={{
        users,
        currentUser,
        projects,
        accessibleProjects,
        currentProject,
        memberships,
        currentProjectMembers,
        pendingInvitationsForUser,
        visibleScheduleStages,
        currentProjectChatMessages,
        access,
        signIn,
        signUp,
        verifyEmail,
        resetPassword,
        signOut,
        selectProject,
        createProject,
        markProjectCompleted,
        deleteProject,
        inviteCrewLeader,
        acceptInvitation,
        declineInvitation,
        updateMemberPermissions,
        revokeMember,
        confirmStageDraft,
        addStage,
        updateStage,
        deleteStage,
        moveStage,
        updateStageProgress,
        appendProjectChatMessages,
        clearProjectChat,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppStore must be used inside AppProvider");
  }
  return ctx;
}