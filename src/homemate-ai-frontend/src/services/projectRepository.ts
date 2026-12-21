// Reads the signed-in user's projects and memberships from Supabase and maps
// the database rows (snake_case) to the app's domain types (camelCase).
// Row-level security decides what comes back: owners get everything for their
// projects; crew leaders get the project header, their own membership row and
// only the stages assigned to them.
import { supabase } from "../lib/supabase";
import {
  BudgetCategory,
  Expense,
  Project,
  ProjectMember,
  StageSummary,
  UserProfile,
} from "../types/domain";
import { resolveDefaultRole } from "../utils/roles";

interface StageRow {
  id: string;
  name: string;
  sequence_order: number;
  status: StageSummary["status"];
  planned_start_date: string | null;
  planned_end_date: string | null;
  actual_start_date: string | null;
  actual_end_date: string | null;
  progress_note: string | null;
}

interface ExpenseRow {
  id: string;
  project_id: string;
  category_id: string;
  stage_id: string | null;
  item_name: string;
  quantity: number | string;
  unit: string;
  unit_price: number | string;
  line_total: number | string;
  transaction_date: string;
  note: string | null;
  created_at: string;
}

interface ProjectRow {
  id: string;
  owner_id: string;
  name: string;
  construction_type: Project["projectType"];
  floor_count: number | null;
  floor_area_m2: number | string | null;
  target_start_date: string | null;
  status: "active" | "completed" | "archived";
  project_budgets:
    | { total_planned_amount: number }
    | { total_planned_amount: number }[]
    | null;
  budget_categories: {
    id: string;
    name: string;
    planned_amount: number;
    sort_order: number;
  }[];
  expenses?: ExpenseRow[] | null;
  stages: StageRow[];
}

interface MemberRow {
  id: string;
  project_id: string;
  user_id: string;
  status: "invited" | "active" | "revoked";
  can_record_attendance: boolean;
  can_update_assigned_stages: boolean;
  invited_at: string;
  profiles: { full_name: string } | { full_name: string }[] | null;
  stage_assignments: { stage_id: string }[];
}

function one<T>(value: T | T[] | null | undefined): T | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

function opt<T>(value: T | null | undefined): T | undefined {
  return value ?? undefined;
}

export function mapStage(row: StageRow): StageSummary {
  return {
    id: row.id,
    name: row.name,
    sequenceOrder: row.sequence_order,
    status: row.status,
    plannedStartDate: opt(row.planned_start_date),
    plannedEndDate: opt(row.planned_end_date),
    actualStartDate: opt(row.actual_start_date),
    actualEndDate: opt(row.actual_end_date),
    progressNote: opt(row.progress_note),
  };
}

export function mapExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    projectId: row.project_id,
    categoryId: row.category_id,
    stageId: opt(row.stage_id),
    itemName: row.item_name,
    quantity: Number(row.quantity),
    unit: row.unit,
    unitPrice: Number(row.unit_price),
    lineTotal: Number(row.line_total),
    transactionDate: row.transaction_date,
    note: opt(row.note),
    createdAt: opt(row.created_at),
  };
}

function mapProject(row: ProjectRow): Project {
  const categories: BudgetCategory[] = [...(row.budget_categories ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c) => ({
      id: c.id,
      projectId: row.id,
      name: c.name,
      plannedAmount: Number(c.planned_amount),
    }));

  const expenses: Expense[] = [...(row.expenses ?? [])]
    .map(mapExpense)
    .sort((a, b) => {
      if (a.transactionDate !== b.transactionDate) {
        return b.transactionDate.localeCompare(a.transactionDate);
      }
      return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    });

  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    projectType: row.construction_type,
    floorCount: opt(row.floor_count),
    floorAreaM2: row.floor_area_m2 == null ? undefined : Number(row.floor_area_m2),
    startDate: row.target_start_date ?? "",
    status: row.status === "active" ? "active" : "completed",
    totalPlannedBudget: Number(one(row.project_budgets)?.total_planned_amount ?? 0),
    categories,
    expenses,
    stages: (row.stages ?? []).map(mapStage),
  };
}

export interface WorkspaceData {
  profile: UserProfile;
  users: UserProfile[];
  projects: Project[];
  memberships: ProjectMember[];
}

export interface SessionUser {
  id: string;
  email?: string;
  storedRole?: unknown; // default_role from the sign-up form, if any
}

// Keeps only what the app needs from the Supabase Auth user.
export function toSessionUser(user: {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}): SessionUser {
  return { id: user.id, email: user.email, storedRole: user.user_metadata?.default_role };
}

export async function loadWorkspace(user: SessionUser): Promise<WorkspaceData> {
  const email = (user.email ?? "").toLowerCase();

  const [profileRes, projectRes, memberRes] = await Promise.all([
    supabase.from("profiles").select("id, full_name").eq("id", user.id).maybeSingle(),
    supabase
      .from("projects")
      .select(
        `id, owner_id, name, construction_type, floor_count, floor_area_m2,
         target_start_date, status,
         project_budgets ( total_planned_amount ),
         budget_categories ( id, name, planned_amount, sort_order ),
         expenses ( id, project_id, category_id, stage_id, item_name, quantity, unit,
                    unit_price, line_total, transaction_date, note, created_at ),
         stages ( id, name, sequence_order, status, planned_start_date, planned_end_date,
                  actual_start_date, actual_end_date, progress_note )`
      )
      .neq("status", "archived")
      .order("created_at", { ascending: true }),
    supabase
      .from("project_members")
      .select(
        `id, project_id, user_id, status, can_record_attendance,
         can_update_assigned_stages, invited_at,
         profiles ( full_name ),
         stage_assignments ( stage_id )`
      )
      .neq("status", "revoked"),
  ]);

  if (profileRes.error) throw profileRes.error;
  if (projectRes.error) throw projectRes.error;
  if (memberRes.error) throw memberRes.error;

  const memberRows = (memberRes.data ?? []) as unknown as MemberRow[];
  const profile: UserProfile = {
    id: user.id,
    email,
    fullName: profileRes.data?.full_name ?? email,
    emailVerified: true,
    defaultRole: resolveDefaultRole(
      user.storedRole,
      memberRows.some((m) => m.user_id === user.id)
    ),
  };

  const memberships: ProjectMember[] = memberRows.map((m) => {
    const name = one(m.profiles)?.full_name ?? "";
    return {
      id: m.id,
      projectId: m.project_id,
      userId: m.user_id,
      // profiles has no e-mail column; only the signed-in user's own e-mail is known.
      invitedEmail: m.user_id === user.id ? email : "",
      invitedName: name,
      status: m.status,
      canRecordAttendance: m.can_record_attendance,
      canUpdateAssignedStages: m.can_update_assigned_stages,
      assignedStageIds: (m.stage_assignments ?? []).map((a) => a.stage_id),
      invitedAt: m.invited_at.slice(0, 10),
    };
  });

  const users: UserProfile[] = [profile];
  for (const m of memberships) {
    if (m.userId && !users.some((u) => u.id === m.userId)) {
      users.push({
        id: m.userId,
        email: m.invitedEmail,
        fullName: m.invitedName,
        emailVerified: true,
        defaultRole: "crew_leader",
      });
    }
  }

  return {
    profile,
    users,
    projects: ((projectRes.data ?? []) as unknown as ProjectRow[]).map(mapProject),
    memberships,
  };
}

// Turns a Supabase / PostgREST error into a message the user can act on.
export function describeError(error: unknown, fallback: string): string {
  const message =
    typeof error === "object" && error && "message" in error
      ? String((error as { message: unknown }).message)
      : "";
  if (message.includes("ACTIVE_PROJECT_LIMIT")) {
    return "Active project limit reached: you can manage up to 2 active projects at a time.";
  }
  if (message.includes("FORBIDDEN") || message.includes("row-level security")) {
    return "You do not have permission to do this.";
  }
  if (message.includes("INVITATION_NOT_FOUND")) {
    return "This invitation is no longer available.";
  }
  if (message.includes("Invalid login credentials")) {
    return "Invalid credentials. Please check your email and password.";
  }
  if (message.includes("Email not confirmed")) {
    return "Please verify your email address before signing in.";
  }
  if (message.includes("Failed to fetch") || message.includes("Network request failed")) {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return message ? `${fallback} (${message})` : fallback;
}
