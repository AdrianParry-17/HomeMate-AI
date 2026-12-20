// Real InviteStore. Project, membership and assignment queries use the caller's
// JWT, so RLS (members_owner, assignments_owner) applies on top of the handler's
// owner check. Only the Auth admin calls use the service role key, which the
// Edge Runtime provides as SUPABASE_SERVICE_ROLE_KEY and never reaches the app.
import { createClient, SupabaseClient, User } from "@supabase/supabase-js";
import { clientForRequest } from "../_shared/supabaseStores.ts";
import { AppError } from "../_shared/errors.ts";
import { AuthUser, InviteContext, InviteStore, MemberStatus, Permissions, SentInvite } from "./handler.ts";

const LIST_PAGE_SIZE = 1000;
const LIST_MAX_PAGES = 50;

function dbError(action: string, err: { message: string }): AppError {
  console.error(`${action}: ${err.message}`);
  return new AppError("INTERNAL", `Could not ${action}. Please try again.`);
}

function adminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) {
    throw new AppError("INTERNAL", "Supabase environment is not configured.");
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isConfirmed(u: User): boolean {
  return Boolean(u.email_confirmed_at || u.confirmed_at || u.last_sign_in_at);
}

class SupabaseInviteStore implements InviteStore {
  private admin?: SupabaseClient;

  constructor(private readonly db: SupabaseClient) {}

  private auth() {
    this.admin ??= adminClient();
    return this.admin.auth.admin;
  }

  async getProjectOwner(projectId: string): Promise<string | null> {
    const { data, error } = await this.db.from("projects").select("owner_id")
      .eq("id", projectId).maybeSingle();
    if (error) throw dbError("load the project", error);
    return data?.owner_id ?? null;
  }

  async countStagesInProject(
    projectId: string,
    stageIds: string[],
  ): Promise<number> {
    const { count, error } = await this.db
      .from("stages")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .in("id", stageIds);
    if (error) throw dbError("check the stages", error);
    return count ?? 0;
  }

  async findMember(
    projectId: string,
    userId: string,
  ): Promise<{ id: string; status: MemberStatus } | null> {
    const { data, error } = await this.db
      .from("project_members")
      .select("id, status")
      .eq("project_id", projectId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw dbError("check the existing membership", error);
    return data ? { id: data.id, status: data.status as MemberStatus } : null;
  }

  async insertMember(
    projectId: string,
    userId: string,
    perms: Permissions,
  ): Promise<string> {
    const { data, error } = await this.db
      .from("project_members")
      .insert({
        project_id: projectId,
        user_id: userId,
        status: "invited",
        can_record_attendance: perms.canRecordAttendance,
        can_update_assigned_stages: perms.canUpdateAssignedStages,
      })
      .select("id")
      .single();
    if (error) throw dbError("save the invitation", error);
    return data.id;
  }

  // A pending or revoked membership becomes a fresh invitation.
  async renewMember(memberId: string, perms: Permissions): Promise<void> {
    const { error } = await this.db
      .from("project_members")
      .update({
        status: "invited",
        accepted_at: null,
        invited_at: new Date().toISOString(),
        can_record_attendance: perms.canRecordAttendance,
        can_update_assigned_stages: perms.canUpdateAssignedStages,
      })
      .eq("id", memberId);
    if (error) throw dbError("save the invitation", error);
  }

  async deleteMember(memberId: string): Promise<void> {
    const { error } = await this.db.from("project_members").delete().eq(
      "id",
      memberId,
    );
    if (error) throw dbError("undo the invitation", error);
  }

  async replaceAssignments(
    projectId: string,
    memberId: string,
    stageIds: string[],
  ): Promise<void> {
    const del = await this.db.from("stage_assignments").delete().eq(
      "member_id",
      memberId,
    );
    if (del.error) throw dbError("save the stage assignments", del.error);
    if (stageIds.length === 0) return;
    const ins = await this.db
      .from("stage_assignments")
      .insert(
        stageIds.map((stageId) => ({
          project_id: projectId,
          stage_id: stageId,
          member_id: memberId,
        })),
      );
    if (ins.error) throw dbError("save the stage assignments", ins.error);
  }

  async findAuthUser(email: string): Promise<AuthUser | null> {
    for (let page = 1; page <= LIST_MAX_PAGES; page++) {
      const { data, error } = await this.auth().listUsers({
        page,
        perPage: LIST_PAGE_SIZE,
      });
      if (error) throw dbError("look up the account", error);
      const user = data.users.find((u) => u.email?.toLowerCase() === email);
      if (user) return { id: user.id, confirmed: isConfirmed(user) };
      if (data.users.length < LIST_PAGE_SIZE) return null;
    }
    throw new AppError(
      "INTERNAL",
      "Could not look up the account. Please try again.",
    );
  }

  async sendInvite(
    email: string,
    fullName: string | undefined,
    redirectTo: string | undefined,
  ): Promise<SentInvite> {
    const meta = fullName ? { full_name: fullName } : undefined;
    const sent = await this.auth().inviteUserByEmail(email, {
      data: meta,
      redirectTo,
    });
    if (!sent.error && sent.data.user) {
      return { userId: sent.data.user.id, emailSent: true };
    }

    // The email could not be sent (for example the default Supabase mailer only
    // delivers to the project team, or the hourly limit was reached). Create the
    // invitation without an email and give the owner the link to share.
    console.warn(
      `Invitation email not sent: ${sent.error?.message ?? "no user returned"}`,
    );
    const link = await this.auth().generateLink({
      type: "invite",
      email,
      options: { data: meta, redirectTo },
    });
    if (link.error || !link.data.user) {
      throw dbError(
        "create the invitation",
        link.error ?? { message: "no user returned" },
      );
    }
    return {
      userId: link.data.user.id,
      emailSent: false,
      inviteLink: link.data.properties?.action_link,
    };
  }
}

export async function authenticateInviter(
  req: Request,
): Promise<InviteContext> {
  const { db, userId, email } = await clientForRequest(req);
  return { userId, email, store: new SupabaseInviteStore(db) };
}
