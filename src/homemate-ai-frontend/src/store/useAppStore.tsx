import React, { createContext, useContext, useMemo, useState } from "react";
import {
  createDefaultCategories,
  SEED_MEMBERSHIPS,
  SEED_PROJECTS,
  SEED_USERS,
} from "../data/mockSeed";
import {
  AccountRolePreference,
  EffectiveProjectAccess,
  Project,
  ProjectMember,
  UserProfile,
} from "../types/domain";
import { resolveProjectAccess } from "../utils/permissions";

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

interface AppContextValue {
  users: UserProfile[];
  currentUser: UserProfile | null;
  projects: Project[];
  accessibleProjects: Project[];
  currentProject: Project | null;
  memberships: ProjectMember[];
  currentProjectMembers: ProjectMember[];
  pendingInvitationsForUser: ProjectMember[];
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
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<UserProfile[]>(SEED_USERS);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>(SEED_PROJECTS);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [memberships, setMemberships] =
    useState<ProjectMember[]>(SEED_MEMBERSHIPS);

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

    // H5 (PA3): Per-project roles (no rigid global role lock on sign-in).
    // If the user selected a preferred context on SCR-01, prioritize matching project first.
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