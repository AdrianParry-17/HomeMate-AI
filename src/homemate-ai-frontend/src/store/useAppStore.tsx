import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { initialAuthLinkType, isSupabaseConfigured, supabase } from "../lib/supabase";
import { describeError, loadWorkspace } from "../services/projectRepository";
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
import {
  ExpenseFormInput,
  validateCategoryName,
  validateExpenseInput,
} from "../utils/budgetMetrics";
import { formatVnd } from "../utils/currency";
import { validateNewPassword } from "../utils/password";
import { resolveProjectAccess } from "../utils/permissions";
import {
  canTransitionStageStatus,
  STAGE_NOTE_MAX,
  validateStageFields,
} from "../utils/stageRules";

// BR-01 & AC-02: Each Household Owner can manage at most 2 active projects simultaneously
export const MAX_ACTIVE_PROJECTS = 2;

export type PasswordSetupReason = "recovery" | "invite";

interface ActionResult {
  ok: boolean;
  error?: string;
  info?: string;
}

// Result of the invite-crew Edge Function. When the email could not be sent,
// inviteLink lets the owner share the invitation another way.
export interface InviteResult extends ActionResult {
  emailSent?: boolean;
  existingAccount?: boolean;
  inviteLink?: string;
}

// supabase.functions.invoke reports a non-2xx answer as a generic
// FunctionsHttpError; the function's own { error: { message } } is in its context.
async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  const context = (error as { context?: unknown } | null)?.context;
  if (context instanceof Response) {
    try {
      const body = await context.json();
      const message = body?.error?.message;
      if (typeof message === "string" && message) return message;
    } catch {
      // not JSON: fall through to the generic message
    }
  }
  return describeError(error, fallback);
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
  ) => Promise<ActionResult>;
  signUp: (params: {
    fullName: string;
    email: string;
    password: string;
    role: AccountRolePreference;
  }) => Promise<ActionResult & { pendingVerificationEmail?: string }>;
  verifyEmail: (email: string) => Promise<ActionResult>;
  resetPassword: (email: string) => Promise<ActionResult>;
  // Set when the app was opened from a password reset or crew invitation link:
  // the user is signed in by the link and must choose a password first.
  passwordSetupReason: PasswordSetupReason | null;
  updatePassword: (password: string, confirmPassword: string) => Promise<ActionResult>;
  signOut: () => Promise<void>;

  selectProject: (projectId: string) => ActionResult;
  createProject: (input: CreateProjectInput) => Promise<ActionResult>;
  markProjectCompleted: (projectId: string) => Promise<ActionResult>;
  deleteProject: (projectId: string) => Promise<ActionResult>;

  inviteCrewLeader: (input: InviteCrewInput) => Promise<InviteResult>;
  acceptInvitation: (membershipId: string) => Promise<ActionResult>;
  declineInvitation: (membershipId: string) => Promise<ActionResult>;
  updateMemberPermissions: (
    membershipId: string,
    patch: {
      canRecordAttendance: boolean;
      canUpdateAssignedStages: boolean;
      assignedStageIds: string[];
    }
  ) => Promise<ActionResult>;
  revokeMember: (membershipId: string) => Promise<ActionResult>;

  // F01: Budget, Categories & Expenses
  saveBudgetSetup: (input: {
    totalPlannedBudget: number;
    categories: { id: string; plannedAmount: number }[];
  }) => Promise<ActionResult & { warning?: string }>;
  addBudgetCategory: (
    name: string,
    plannedAmount: number
  ) => Promise<ActionResult & { warning?: string }>;
  renameBudgetCategory: (
    categoryId: string,
    newName: string
  ) => Promise<ActionResult>;
  deleteBudgetCategory: (categoryId: string) => Promise<ActionResult>;
  addExpense: (input: ExpenseFormInput) => Promise<ActionResult>;
  updateExpense: (
    expenseId: string,
    input: ExpenseFormInput
  ) => Promise<ActionResult>;
  deleteExpense: (expenseId: string) => Promise<ActionResult>;

  // F02: Stage planning & progress
  confirmStageDraft: (
    drafts: StageDraft[],
    mode?: "replace" | "append"
  ) => Promise<ActionResult>;
  addStage: (input: StageEditInput) => Promise<ActionResult>;
  updateStage: (stageId: string, input: StageEditInput) => Promise<ActionResult>;
  deleteStage: (stageId: string) => Promise<ActionResult>;
  moveStage: (stageId: string, direction: "up" | "down") => Promise<ActionResult>;
  updateStageProgress: (
    stageId: string,
    patch: StageProgressPatch
  ) => Promise<ActionResult>;

  // F04: AI Assistant chat messages scoped per project (kept in memory until
  // the ask-assistant Edge Function stores them in ai_chat_messages).
  appendProjectChatMessages: (
    projectId: string,
    newMessages: AiChatMessage[]
  ) => void;
  clearProjectChat: (projectId: string) => void;

  // Reloads projects and memberships from Supabase.
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function isValidIsoDate(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(dateStr);
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DECLINED_INVITES_STORAGE_PREFIX = "homemate_declined_invitations_v1_";

function loadDeclinedInvitationIds(userId: string): string[] {
  if (
    Platform.OS !== "web" ||
    typeof window === "undefined" ||
    !window.localStorage
  ) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(
      `${DECLINED_INVITES_STORAGE_PREFIX}${userId}`
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function saveDeclinedInvitationIds(userId: string, ids: string[]): void {
  if (
    Platform.OS !== "web" ||
    typeof window === "undefined" ||
    !window.localStorage
  ) {
    return;
  }
  try {
    window.localStorage.setItem(
      `${DECLINED_INVITES_STORAGE_PREFIX}${userId}`,
      JSON.stringify(ids)
    );
  } catch {
    // Ignore storage errors
  }
}

// Where Supabase sends the user back after e-mail links (verification, reset).
function authRedirectUrl(): string | undefined {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return window.location.origin;
  }
  return undefined;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [sessionUser, setSessionUser] = useState<{ id: string; email?: string } | null>(
    null
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [memberships, setMemberships] = useState<ProjectMember[]>([]);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [dismissedInvitationIds, setDismissedInvitationIds] = useState<string[]>([]);
  const [passwordSetupReason, setPasswordSetupReason] = useState<PasswordSetupReason | null>(
    initialAuthLinkType === "recovery" || initialAuthLinkType === "invite" ? initialAuthLinkType : null
  );
  const [chatMessagesByProject, setChatMessagesByProject] = useState<
    Record<string, AiChatMessage[]>
  >({});

  const clearWorkspace = useCallback(() => {
    setCurrentUser(null);
    setUsers([]);
    setProjects([]);
    setMemberships([]);
    setCurrentProjectId(null);
    setDismissedInvitationIds([]);
    setChatMessagesByProject({});
  }, []);

  const loadFor = useCallback(
    async (user: { id: string; email?: string }) => {
      const data = await loadWorkspace(user);
      setCurrentUser(data.profile);
      setUsers(data.users);
      setProjects(data.projects);
      setMemberships(data.memberships);
      setDismissedInvitationIds(loadDeclinedInvitationIds(user.id));
      return data;
    },
    []
  );

  const refresh = useCallback(async () => {
    if (!sessionUser) return;
    await loadFor(sessionUser);
  }, [sessionUser, loadFor]);

  // Restore the saved session on start and follow sign-in / sign-out events.
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }
    let cancelled = false;

    supabase.auth.getSession().then(async ({ data }) => {
      const user = data.session?.user;
      if (user && !cancelled) {
        setSessionUser({ id: user.id, email: user.email });
        try {
          await loadFor({ id: user.id, email: user.email });
        } catch {
          // The screen will show empty data; the user can sign in again.
        }
      }
      if (!cancelled) setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // FR-02: opened from a password reset link; ask for the new password.
      if (event === "PASSWORD_RECOVERY") setPasswordSetupReason("recovery");
      if (event === "SIGNED_OUT" || !session) {
        setPasswordSetupReason(null);
        setSessionUser(null);
        clearWorkspace();
      } else {
        setSessionUser({ id: session.user.id, email: session.user.email });
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [loadFor, clearWorkspace]);

  const accessibleProjects = useMemo(() => {
    if (!currentUser) return [];
    return projects.filter((proj) => {
      if (proj.ownerId === currentUser.id) return true;
      return memberships.some(
        (m) =>
          m.projectId === proj.id &&
          m.status === "active" &&
          m.userId === currentUser.id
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
        m.userId === currentUser.id &&
        !dismissedInvitationIds.includes(m.id)
    );
  }, [currentUser, memberships, dismissedInvitationIds]);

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
          m.userId === currentUser.id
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
    // RLS already returns only assigned stages; the filter keeps the UI consistent.
    return sorted.filter((st) =>
      activeCrewMembership.assignedStageIds.includes(st.id)
    );
  }, [currentProject, access, activeCrewMembership]);

  const currentProjectChatMessages = useMemo(() => {
    if (!currentProject || !access.canReadWriteFinancialsAndAI) return [];
    return chatMessagesByProject[currentProject.id] ?? [];
  }, [currentProject, access.canReadWriteFinancialsAndAI, chatMessagesByProject]);

  // Runs a write, then reloads the workspace so every screen sees the new data.
  const write = async (
    fallbackError: string,
    run: () => Promise<{ error: unknown } | void>,
    info?: string
  ): Promise<ActionResult> => {
    try {
      const res = await run();
      if (res && res.error) {
        return { ok: false, error: describeError(res.error, fallbackError) };
      }
      await refresh();
      return { ok: true, info };
    } catch (err) {
      return { ok: false, error: describeError(err, fallbackError) };
    }
  };

  // ===========================================================================
  // Authentication (Supabase Auth)
  // ===========================================================================

  const signIn = async (
    identifier: string,
    password: string,
    preferredRoleContext?: AccountRolePreference
  ): Promise<ActionResult> => {
    const email = identifier.trim().toLowerCase();
    if (!email || !password) {
      return { ok: false, error: "Please enter your email and password." };
    }
    if (!EMAIL_REGEX.test(email)) {
      return {
        ok: false,
        error: "Please enter a valid email address. Phone sign-in is not available yet.",
      };
    }
    if (!isSupabaseConfigured) {
      return {
        ok: false,
        error: "The app is not connected to Supabase. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return { ok: false, error: describeError(error, "Sign in failed.") };
    }

    const user = { id: data.user.id, email: data.user.email };
    setSessionUser(user);
    try {
      const ws = await loadFor(user);
      const userProjects = ws.projects.filter(
        (p) =>
          p.ownerId === user.id ||
          ws.memberships.some(
            (m) => m.projectId === p.id && m.status === "active" && m.userId === user.id
          )
      );
      let initialProject = userProjects[0] ?? null;
      if (preferredRoleContext === "crew_leader") {
        initialProject = userProjects.find((p) => p.ownerId !== user.id) ?? initialProject;
      } else if (preferredRoleContext === "owner") {
        initialProject = userProjects.find((p) => p.ownerId === user.id) ?? initialProject;
      }
      setCurrentProjectId(initialProject?.id ?? null);
    } catch (err) {
      return { ok: false, error: describeError(err, "Signed in, but loading your projects failed.") };
    }
    return { ok: true };
  };

  const signUp = async (params: {
    fullName: string;
    email: string;
    password: string;
    role: AccountRolePreference;
  }): Promise<ActionResult & { pendingVerificationEmail?: string }> => {
    const name = params.fullName.trim();
    const email = params.email.trim().toLowerCase();

    if (name.length < 2) {
      return { ok: false, error: "Please enter your full name (at least 2 characters)." };
    }
    if (!EMAIL_REGEX.test(email)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    if (params.password.length < 8) {
      return { ok: false, error: "Password must be at least 8 characters long." };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password: params.password,
      options: {
        // handle_new_user() creates the profile from this full_name.
        data: { full_name: name, default_role: params.role },
        emailRedirectTo: authRedirectUrl(),
      },
    });
    if (error) {
      return { ok: false, error: describeError(error, "Sign up failed.") };
    }
    // Supabase returns a user with no identities when the e-mail already exists.
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return { ok: false, error: "This email address is already registered." };
    }
    if (data.session) {
      // E-mail confirmation is turned off in this Supabase project.
      await supabase.auth.signOut();
      return { ok: true, info: "Account created. You can sign in now." };
    }
    return {
      ok: true,
      pendingVerificationEmail: email,
      info: `Verification link sent to ${email}. Open it, then sign in.`,
    };
  };

  // Sends the verification e-mail again. The account is verified when the
  // user opens the link in that e-mail.
  const verifyEmail = async (email: string): Promise<ActionResult> => {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: authRedirectUrl() },
    });
    if (error) {
      return { ok: false, error: describeError(error, "Could not resend the verification email.") };
    }
    return {
      ok: true,
      info: "Verification email sent again. Open the link in it, then sign in.",
    };
  };

  // FR-02 step 1: email a reset link. The new password is chosen on the
  // set-password screen after the link signs the user in (updatePassword).
  const resetPassword = async (email: string): Promise<ActionResult> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      return { ok: false, error: "Please enter your registered email address." };
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: authRedirectUrl(),
    });
    if (error) {
      return { ok: false, error: describeError(error, "Password reset failed.") };
    }
    return {
      ok: true,
      info: `If ${cleanEmail} is registered, a password reset link has been sent.`,
    };
  };

  // FR-02 step 2 (and a new crew leader's first password): the reset or
  // invitation link has already signed the user in.
  const updatePassword = async (password: string, confirmPassword: string): Promise<ActionResult> => {
    const invalid = validateNewPassword(password, confirmPassword);
    if (invalid) return { ok: false, error: invalid };
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      return { ok: false, error: "This link has expired. Request a new password reset link from the sign-in screen." };
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("different from the old")) {
        return { ok: false, error: "Choose a password that is different from your current one." };
      }
      return { ok: false, error: describeError(error, "Could not save the new password.") };
    }
    setPasswordSetupReason(null);
    return { ok: true, info: "Your password has been saved." };
  };

  const signOut = async () => {
    setPasswordSetupReason(null);
    await supabase.auth.signOut();
    setSessionUser(null);
    clearWorkspace();
  };

  // ===========================================================================
  // Projects
  // ===========================================================================

  const selectProject = (projectId: string): ActionResult => {
    const allowed = accessibleProjects.some((p) => p.id === projectId);
    if (!allowed) {
      return { ok: false, error: "You do not have access to this project." };
    }
    setCurrentProjectId(projectId);
    return { ok: true };
  };

  const createProject = async (input: CreateProjectInput): Promise<ActionResult> => {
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
      return { ok: false, error: "Project name must be between 1 and 120 characters." };
    }
    if (
      input.floorCount !== undefined &&
      (!Number.isInteger(input.floorCount) || input.floorCount < 1 || input.floorCount > 20)
    ) {
      return { ok: false, error: "Number of floors must be an integer between 1 and 20." };
    }
    if (
      input.floorAreaM2 !== undefined &&
      (Number.isNaN(input.floorAreaM2) ||
        input.floorAreaM2 <= 0 ||
        input.floorAreaM2 > 999999.99)
    ) {
      return { ok: false, error: "Floor area must be greater than 0 and up to 999,999.99 m²." };
    }
    const cleanStartDate = (input.startDate || getTodayHoChiMinhIso()).trim();
    if (!isValidIsoDate(cleanStartDate)) {
      return { ok: false, error: "Start date must be a valid date in YYYY-MM-DD format." };
    }
    if (!Number.isInteger(input.totalPlannedBudget) || input.totalPlannedBudget <= 0) {
      return { ok: false, error: "Planned budget must be a valid positive VND amount." };
    }

    try {
      const { data, error } = await supabase
        .from("projects")
        .insert({
          owner_id: currentUser.id,
          name: trimmedName,
          construction_type: input.projectType,
          floor_count: input.floorCount ?? null,
          floor_area_m2: input.floorAreaM2 ?? null,
          target_start_date: cleanStartDate,
        })
        .select("id")
        .single();
      if (error || !data) {
        return { ok: false, error: describeError(error, "Could not create the project.") };
      }
      // The 4 default budget categories are created by the projects_seed_categories trigger.
      const budget = await supabase
        .from("project_budgets")
        .insert({ project_id: data.id, total_planned_amount: input.totalPlannedBudget });
      if (budget.error) {
        return {
          ok: false,
          error: describeError(budget.error, "The project was created, but saving its budget failed."),
        };
      }
      await refresh();
      setCurrentProjectId(data.id);
      return { ok: true, info: `Project "${trimmedName}" created.` };
    } catch (err) {
      return { ok: false, error: describeError(err, "Could not create the project.") };
    }
  };

  const markProjectCompleted = async (projectId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: "Not signed in." };
    const target = projects.find((p) => p.id === projectId);
    if (!target || target.ownerId !== currentUser.id) {
      return { ok: false, error: "Only the project owner can complete this project." };
    }
    return write(
      "Could not complete the project.",
      async () => supabase.from("projects").update({ status: "completed" }).eq("id", projectId),
      `Project "${target.name}" marked as completed.`
    );
  };

  const deleteProject = async (projectId: string): Promise<ActionResult> => {
    if (!currentUser) return { ok: false, error: "Not signed in." };
    const target = projects.find((p) => p.id === projectId);
    if (!target || target.ownerId !== currentUser.id) {
      return { ok: false, error: "Only the project owner can delete this project." };
    }
    const res = await write(
      "Could not delete the project.",
      async () => supabase.from("projects").delete().eq("id", projectId),
      `Project "${target.name}" deleted.`
    );
    if (res.ok) {
      setChatMessagesByProject((prev) => {
        const next = { ...prev };
        delete next[projectId];
        return next;
      });
      if (currentProjectId === projectId) setCurrentProjectId(null);
    }
    return res;
  };

  // ===========================================================================
  // Crew leaders and permissions
  // ===========================================================================

  const inviteCrewLeader = async (input: InviteCrewInput): Promise<InviteResult> => {
    if (!currentUser || !currentProject || !access.isOwner) {
      return { ok: false, error: "Only the project owner can invite crew leaders." };
    }
    const email = input.invitedEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    if (email === currentUser.email.toLowerCase()) {
      return { ok: false, error: "You cannot invite yourself as a crew leader." };
    }
    if (
      input.canUpdateAssignedStages &&
      currentProject.stages.length > 0 &&
      input.assignedStageIds.length === 0
    ) {
      return {
        ok: false,
        error: "Please select at least one stage to assign, or turn off 'Update Assigned Stages'.",
      };
    }

    // Creating or looking up another user's account needs the service role key,
    // so invitations go through the invite-crew Edge Function.
    const fallback = "Could not send the invitation.";
    try {
      const { data, error } = await supabase.functions.invoke("invite-crew", {
        body: {
          project_id: currentProject.id,
          email,
          full_name: input.invitedName.trim() || undefined,
          can_record_attendance: input.canRecordAttendance,
          can_update_assigned_stages: input.canUpdateAssignedStages,
          stage_ids: input.canUpdateAssignedStages ? input.assignedStageIds : [],
          redirect_to: authRedirectUrl(),
        },
      });
      if (error) return { ok: false, error: await functionErrorMessage(error, fallback) };
      const result = (data ?? {}) as { emailSent?: boolean; existingAccount?: boolean; inviteLink?: string };
      await refresh();
      const info = result.emailSent
        ? `Invitation email sent to ${email} (Pending Acceptance).`
        : result.existingAccount
          ? `${email} already has an account and will see the invitation after signing in (Pending Acceptance).`
          : `Invitation created for ${email}, but the email could not be sent. Share the invitation link with them (Pending Acceptance).`;
      return {
        ok: true,
        info,
        emailSent: Boolean(result.emailSent),
        existingAccount: Boolean(result.existingAccount),
        inviteLink: result.inviteLink,
      };
    } catch (err) {
      return { ok: false, error: describeError(err, fallback) };
    }
  };

  const acceptInvitation = async (membershipId: string): Promise<ActionResult> => {
    const invite = memberships.find((m) => m.id === membershipId);
    if (!invite) return { ok: false, error: "Invitation not found." };
    const res = await write("Could not accept the invitation.", async () =>
      supabase.rpc("accept_invitation", { p_project_id: invite.projectId })
    );
    if (res.ok) {
      const nextDismissed = dismissedInvitationIds.filter((id) => id !== membershipId);
      if (nextDismissed.length !== dismissedInvitationIds.length) {
        setDismissedInvitationIds(nextDismissed);
        if (currentUser) saveDeclinedInvitationIds(currentUser.id, nextDismissed);
      }
      setCurrentProjectId(invite.projectId);
    }
    return res;
  };

  // The schema has no "declined" status and crew leaders cannot delete their own
  // membership row, so a declined invitation is persisted per user on this device.
  const declineInvitation = async (membershipId: string): Promise<ActionResult> => {
    const invite = memberships.find((m) => m.id === membershipId);
    if (!invite) return { ok: false, error: "Invitation not found." };
    const next = Array.from(new Set([...dismissedInvitationIds, membershipId]));
    setDismissedInvitationIds(next);
    if (currentUser) {
      saveDeclinedInvitationIds(currentUser.id, next);
    }
    return { ok: true, info: "Invitation hidden. Ask the owner to remove it." };
  };

  const updateMemberPermissions = async (
    membershipId: string,
    patch: {
      canRecordAttendance: boolean;
      canUpdateAssignedStages: boolean;
      assignedStageIds: string[];
    }
  ): Promise<ActionResult> => {
    if (!access.isOwner) {
      return { ok: false, error: "Only the owner can modify permissions." };
    }
    const member = memberships.find((m) => m.id === membershipId);
    if (!member) return { ok: false, error: "Member not found." };

    return write("Could not update the permissions.", async () => {
      const upd = await supabase
        .from("project_members")
        .update({
          can_record_attendance: patch.canRecordAttendance,
          can_update_assigned_stages: patch.canUpdateAssignedStages,
        })
        .eq("id", membershipId);
      if (upd.error) return upd;

      const del = await supabase.from("stage_assignments").delete().eq("member_id", membershipId);
      if (del.error) return del;

      const stageIds = patch.canUpdateAssignedStages ? patch.assignedStageIds : [];
      if (stageIds.length === 0) return;
      return supabase.from("stage_assignments").insert(
        stageIds.map((stageId) => ({
          project_id: member.projectId,
          stage_id: stageId,
          member_id: membershipId,
        }))
      );
    });
  };

  const revokeMember = async (membershipId: string): Promise<ActionResult> => {
    if (!access.isOwner) {
      return { ok: false, error: "Only the owner can revoke access." };
    }
    return write("Could not revoke access.", async () =>
      supabase.from("project_members").update({ status: "revoked" }).eq("id", membershipId)
    );
  };

  // ===========================================================================
  // F01: Budget, Categories & Expense Tracking
  // ===========================================================================

  const buildAllocationWarning = (
    totalBudget: number,
    categories: { plannedAmount: number }[]
  ): string | undefined => {
    const allocated = categories.reduce((sum, c) => sum + c.plannedAmount, 0);
    if (totalBudget > 0 && allocated > totalBudget) {
      const diff = allocated - totalBudget;
      return `Warning: Category allocations (${formatVnd(allocated)}) exceed the total budget (${formatVnd(totalBudget)}) by ${formatVnd(diff)}.`;
    }
    return undefined;
  };

  const saveBudgetSetup = async (input: {
    totalPlannedBudget: number;
    categories: { id: string; plannedAmount: number }[];
  }): Promise<ActionResult & { warning?: string }> => {
    if (!currentUser || !currentProject || !access.canReadWriteFinancialsAndAI) {
      return { ok: false, error: "Only the Household Owner can manage the project budget." };
    }
    if (
      !Number.isInteger(input.totalPlannedBudget) ||
      input.totalPlannedBudget <= 0
    ) {
      return {
        ok: false,
        error: "Total planned budget must be a whole positive VND amount greater than 0.",
      };
    }
    for (const cat of input.categories) {
      if (!Number.isInteger(cat.plannedAmount) || cat.plannedAmount < 0) {
        return {
          ok: false,
          error: "Each category planned amount must be a whole VND integer (0 or greater).",
        };
      }
    }

    const projectId = currentProject.id;
    const res = await write(
      "Could not save the budget setup.",
      async () => {
        const budgetRes = await supabase
          .from("project_budgets")
          .upsert(
            {
              project_id: projectId,
              total_planned_amount: input.totalPlannedBudget,
            },
            { onConflict: "project_id" }
          );
        if (budgetRes.error) return budgetRes;

        for (const cat of input.categories) {
          const catRes = await supabase
            .from("budget_categories")
            .update({ planned_amount: cat.plannedAmount })
            .eq("id", cat.id)
            .eq("project_id", projectId);
          if (catRes.error) return catRes;
        }
      },
      "Budget and categories saved."
    );

    if (!res.ok) return res;
    const warning = buildAllocationWarning(
      input.totalPlannedBudget,
      input.categories
    );
    return { ...res, warning };
  };

  const addBudgetCategory = async (
    name: string,
    plannedAmount: number
  ): Promise<ActionResult & { warning?: string }> => {
    if (!currentUser || !currentProject || !access.canReadWriteFinancialsAndAI) {
      return { ok: false, error: "Only the Household Owner can add budget categories." };
    }
    const nameCheck = validateCategoryName(name, currentProject.categories);
    if (!nameCheck.ok) return { ok: false, error: nameCheck.error };

    if (!Number.isInteger(plannedAmount) || plannedAmount < 0) {
      return {
        ok: false,
        error: "Category amount must be a whole VND integer (0 or greater).",
      };
    }

    const nextSort = currentProject.categories.length + 1;
    const projectId = currentProject.id;
    const res = await write(
      "Could not add budget category.",
      async () =>
        supabase.from("budget_categories").insert({
          project_id: projectId,
          name: nameCheck.name,
          planned_amount: plannedAmount,
          sort_order: nextSort,
        }),
      `Added category "${nameCheck.name}".`
    );

    if (!res.ok) return res;
    const warning = buildAllocationWarning(currentProject.totalPlannedBudget, [
      ...currentProject.categories,
      { plannedAmount },
    ]);
    return { ...res, warning };
  };

  const renameBudgetCategory = async (
    categoryId: string,
    newName: string
  ): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canReadWriteFinancialsAndAI) {
      return { ok: false, error: "Only the Household Owner can rename categories." };
    }
    if (!currentProject.categories.some((c) => c.id === categoryId)) {
      return { ok: false, error: "Category not found." };
    }
    const nameCheck = validateCategoryName(
      newName,
      currentProject.categories,
      categoryId
    );
    if (!nameCheck.ok) return { ok: false, error: nameCheck.error };

    return write(
      "Could not rename category.",
      async () =>
        supabase
          .from("budget_categories")
          .update({ name: nameCheck.name })
          .eq("id", categoryId)
          .eq("project_id", currentProject.id),
      `Renamed category to "${nameCheck.name}".`
    );
  };

  const deleteBudgetCategory = async (
    categoryId: string
  ): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canReadWriteFinancialsAndAI) {
      return { ok: false, error: "Only the Household Owner can delete categories." };
    }
    const target = currentProject.categories.find((c) => c.id === categoryId);
    if (!target) {
      return { ok: false, error: "Category not found." };
    }
    const hasExpenses = (currentProject.expenses ?? []).some(
      (e) => e.categoryId === categoryId
    );
    if (hasExpenses) {
      return {
        ok: false,
        error: `Cannot delete "${target.name}" because expenses are already recorded under it.`,
      };
    }

    return write(
      "Could not delete category.",
      async () =>
        supabase
          .from("budget_categories")
          .delete()
          .eq("id", categoryId)
          .eq("project_id", currentProject.id),
      `Deleted category "${target.name}".`
    );
  };

  const addExpense = async (input: ExpenseFormInput): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canReadWriteFinancialsAndAI) {
      return { ok: false, error: "Only the Household Owner can record expenses." };
    }
    const check = validateExpenseInput(
      input,
      currentProject.categories.map((c) => c.id)
    );
    if (!check.ok) return { ok: false, error: check.error };

    const { data } = check;
    if (
      data.stageId &&
      !currentProject.stages.some((s) => s.id === data.stageId)
    ) {
      return { ok: false, error: "Selected construction stage was not found." };
    }

    return write(
      "Could not save expense.",
      async () =>
        supabase.from("expenses").insert({
          project_id: currentProject.id,
          category_id: data.categoryId,
          stage_id: data.stageId ?? null,
          item_name: data.itemName,
          quantity: data.quantity,
          unit: data.unit,
          unit_price: data.unitPrice,
          transaction_date: data.transactionDate,
          note: data.note ?? null,
          created_by: currentUser.id,
        }),
      `Saved expense "${data.itemName}" (${formatVnd(data.lineTotal)}).`
    );
  };

  const updateExpense = async (
    expenseId: string,
    input: ExpenseFormInput
  ): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canReadWriteFinancialsAndAI) {
      return { ok: false, error: "Only the Household Owner can edit expenses." };
    }
    const existing = (currentProject.expenses ?? []).find(
      (e) => e.id === expenseId
    );
    if (!existing) {
      return { ok: false, error: "Expense not found." };
    }
    const check = validateExpenseInput(
      input,
      currentProject.categories.map((c) => c.id)
    );
    if (!check.ok) return { ok: false, error: check.error };

    const { data } = check;
    if (
      data.stageId &&
      !currentProject.stages.some((s) => s.id === data.stageId)
    ) {
      return { ok: false, error: "Selected construction stage was not found." };
    }

    return write(
      "Could not update expense.",
      async () =>
        supabase
          .from("expenses")
          .update({
            category_id: data.categoryId,
            stage_id: data.stageId ?? null,
            item_name: data.itemName,
            quantity: data.quantity,
            unit: data.unit,
            unit_price: data.unitPrice,
            transaction_date: data.transactionDate,
            note: data.note ?? null,
          })
          .eq("id", expenseId)
          .eq("project_id", currentProject.id),
      `Updated expense "${data.itemName}" (${formatVnd(data.lineTotal)}).`
    );
  };

  const deleteExpense = async (expenseId: string): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canReadWriteFinancialsAndAI) {
      return { ok: false, error: "Only the Household Owner can delete expenses." };
    }
    const existing = (currentProject.expenses ?? []).find(
      (e) => e.id === expenseId
    );
    if (!existing) {
      return { ok: false, error: "Expense not found." };
    }

    return write(
      "Could not delete expense.",
      async () =>
        supabase
          .from("expenses")
          .delete()
          .eq("id", expenseId)
          .eq("project_id", currentProject.id),
      `Deleted expense "${existing.itemName}".`
    );
  };

  // ===========================================================================
  // F02: Construction Stage Planning & Progress
  // ===========================================================================

  // Saves stages in one order: renumbers the given ids 1..n.
  const reorder = (projectId: string, orderedIds: string[]) =>
    supabase.rpc("reorder_stages", { p_project_id: projectId, p_stage_ids: orderedIds });

  const confirmStageDraft = async (
    drafts: StageDraft[],
    mode: "replace" | "append" = "append"
  ): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return { ok: false, error: "Only the Household Owner can confirm an AI stage plan." };
    }
    if (drafts.length === 0) {
      return { ok: false, error: "The stage draft cannot be empty." };
    }

    const rows: { name: string; planned_start_date?: string; planned_end_date?: string }[] = [];
    for (let i = 0; i < drafts.length; i++) {
      const d = drafts[i];
      const check = validateStageFields({
        name: d.name,
        plannedStartDate: d.plannedStartDate,
        plannedEndDate: d.plannedEndDate,
      });
      if (!check.ok) {
        return { ok: false, error: `Draft stage #${i + 1}: ${check.error}` };
      }
      rows.push({
        name: check.data.name,
        planned_start_date: check.data.plannedStartDate,
        planned_end_date: check.data.plannedEndDate,
      });
    }

    const projectId = currentProject.id;
    return write(
      "Could not save the stage plan.",
      async () => {
        if (mode === "replace") {
          // Deleting stages also deletes their crew assignments (ON DELETE CASCADE).
          const del = await supabase.from("stages").delete().eq("project_id", projectId);
          if (del.error) return del;
        }
        return supabase.rpc("confirm_stage_plan", { p_project_id: projectId, p_stages: rows });
      },
      `Confirmed and saved ${rows.length} construction stages as Not Started.`
    );
  };

  const addStage = async (input: StageEditInput): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return { ok: false, error: "Only the Household Owner can add stages." };
    }
    const check = validateStageFields(input);
    if (!check.ok) return { ok: false, error: check.error };

    const nextOrder =
      currentProject.stages.reduce((max, s) => Math.max(max, s.sequenceOrder), 0) + 1;
    return write(
      "Could not add the stage.",
      async () =>
        supabase.from("stages").insert({
          project_id: currentProject.id,
          name: check.data.name,
          sequence_order: nextOrder,
          planned_start_date: check.data.plannedStartDate ?? null,
          planned_end_date: check.data.plannedEndDate ?? null,
        }),
      `Added stage "${check.data.name}".`
    );
  };

  const updateStage = async (stageId: string, input: StageEditInput): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return { ok: false, error: "Only the Household Owner can rename or edit stage definitions." };
    }
    if (!currentProject.stages.some((s) => s.id === stageId)) {
      return { ok: false, error: "Stage not found." };
    }
    const check = validateStageFields(input);
    if (!check.ok) return { ok: false, error: check.error };

    return write(
      "Could not update the stage.",
      async () =>
        supabase
          .from("stages")
          .update({
            name: check.data.name,
            planned_start_date: check.data.plannedStartDate ?? null,
            planned_end_date: check.data.plannedEndDate ?? null,
            actual_start_date: check.data.actualStartDate ?? null,
            actual_end_date: check.data.actualEndDate ?? null,
          })
          .eq("id", stageId),
      `Updated stage "${check.data.name}".`
    );
  };

  const deleteStage = async (stageId: string): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return { ok: false, error: "Only the Household Owner can delete stages." };
    }
    if (!currentProject.stages.some((s) => s.id === stageId)) {
      return { ok: false, error: "Stage not found." };
    }
    const remainingIds = [...currentProject.stages]
      .filter((s) => s.id !== stageId)
      .sort((a, b) => a.sequenceOrder - b.sequenceOrder)
      .map((s) => s.id);
    const projectId = currentProject.id;

    return write(
      "Could not delete the stage.",
      async () => {
        const del = await supabase.from("stages").delete().eq("id", stageId);
        if (del.error || remainingIds.length === 0) return del;
        return reorder(projectId, remainingIds);
      },
      "Stage deleted."
    );
  };

  const moveStage = async (stageId: string, direction: "up" | "down"): Promise<ActionResult> => {
    if (!currentUser || !currentProject || !access.canManageStagesAndMembers) {
      return { ok: false, error: "Only the Household Owner can reorder stages." };
    }
    const sorted = [...currentProject.stages].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
    const index = sorted.findIndex((s) => s.id === stageId);
    if (index === -1) return { ok: false, error: "Stage not found." };

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return { ok: true };

    const reordered = [...sorted];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);

    const projectId = currentProject.id;
    return write("Could not reorder the stages.", async () =>
      reorder(projectId, reordered.map((s) => s.id))
    );
  };

  const updateStageProgress = async (
    stageId: string,
    patch: StageProgressPatch
  ): Promise<ActionResult> => {
    if (!currentUser || !currentProject) {
      return { ok: false, error: "Please sign in first." };
    }
    if (!access.isOwner) {
      if (
        !access.canUpdateAssignedStages ||
        !activeCrewMembership ||
        !activeCrewMembership.assignedStageIds.includes(stageId)
      ) {
        return { ok: false, error: "You do not have permission to update this stage." };
      }
    }

    const stage = currentProject.stages.find((s) => s.id === stageId);
    if (!stage) return { ok: false, error: "Stage not found." };

    const transitionCheck = canTransitionStageStatus(stage.status, patch.status, access.isOwner);
    if (!transitionCheck.ok) return { ok: false, error: transitionCheck.error };

    const note = patch.progressNote?.trim();
    if (note && note.length > STAGE_NOTE_MAX) {
      return { ok: false, error: `Progress note must be at most ${STAGE_NOTE_MAX} characters.` };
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
            error: "Actual start date must be a valid date (YYYY-MM-DD or DD/MM/YYYY).",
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
            error: "Actual end date must be a valid date (YYYY-MM-DD or DD/MM/YYYY).",
          };
        }
        nextActualEnd = parsed;
      }
    }

    if (stage.status === "not_started" && patch.status === "in_progress") {
      nextActualStart = nextActualStart ?? today;
      nextActualEnd = undefined;
    } else if (stage.status === "in_progress" && patch.status === "not_started") {
      nextActualStart = undefined;
      nextActualEnd = undefined;
    } else if (stage.status === "in_progress" && patch.status === "completed") {
      nextActualStart = nextActualStart ?? today;
      nextActualEnd = nextActualEnd ?? today;
    } else if (stage.status === "completed" && patch.status === "in_progress") {
      nextActualEnd = undefined;
    }

    if (nextActualStart && nextActualEnd && nextActualEnd < nextActualStart) {
      return { ok: false, error: "Actual end date cannot be earlier than actual start date." };
    }

    const nextNote =
      patch.progressNote !== undefined ? note || null : stage.progressNote ?? null;

    return write(
      "Could not update the stage progress.",
      async () =>
        supabase.rpc("update_stage_progress", {
          p_stage_id: stageId,
          p_status: patch.status,
          p_actual_start: nextActualStart ?? null,
          p_actual_end: nextActualEnd ?? null,
          p_note: nextNote,
        }),
      `Updated progress for "${stage.name}".`
    );
  };

  // ===========================================================================
  // F04: AI Assistant Chat State (scoped per project, in memory)
  // ===========================================================================

  const appendProjectChatMessages = (projectId: string, newMessages: AiChatMessage[]) => {
    if (!currentUser || !access.canReadWriteFinancialsAndAI) return;
    setChatMessagesByProject((prev) => ({
      ...prev,
      [projectId]: [...(prev[projectId] ?? []), ...newMessages],
    }));
  };

  const clearProjectChat = (projectId: string) => {
    if (!currentUser || !access.canReadWriteFinancialsAndAI) return;
    setChatMessagesByProject((prev) => ({ ...prev, [projectId]: [] }));
  };

  if (!authReady) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
        <Text style={{ marginTop: 12, color: "#64748b" }}>Loading HomeMate AI…</Text>
      </View>
    );
  }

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
        passwordSetupReason,
        updatePassword,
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
        saveBudgetSetup,
        addBudgetCategory,
        renameBudgetCategory,
        deleteBudgetCategory,
        addExpense,
        updateExpense,
        deleteExpense,
        confirmStageDraft,
        addStage,
        updateStage,
        deleteStage,
        moveStage,
        updateStageProgress,
        appendProjectChatMessages,
        clearProjectChat,
        refresh,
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