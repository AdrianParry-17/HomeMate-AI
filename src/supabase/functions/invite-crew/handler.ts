// UC-02 / FR-04: the owner invites a crew leader by email with two scoped
// permissions and, optionally, the stages they may update (BR-03).
//
// 1. Check the input, that the caller owns the project and that every stage
//    belongs to it (caller's JWT, so RLS applies).
// 2. Find the invitee's account, or create it with a Supabase Auth invitation
//    (service role). If the email cannot be sent (no custom SMTP, rate limit),
//    an invitation link is returned for the owner to share instead.
// 3. Create or renew the project_members row (status 'invited') and replace its
//    stage assignments. The crew leader accepts with the RPC accept_invitation.
import { AuthContext, Authenticator, EdgeHandler } from "../_shared/EdgeHandler.ts";
import { AppError } from "../_shared/errors.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_MAX = 254;
export const FULL_NAME_MAX = 100; // profiles.full_name
export const STAGE_IDS_MAX = 100;

export type MemberStatus = "invited" | "active" | "revoked";

export interface InviteRequest {
  projectId: string;
  email: string;
  fullName?: string;
  canRecordAttendance: boolean;
  canUpdateAssignedStages: boolean;
  stageIds: string[];
  redirectTo?: string;
}

export interface Permissions {
  canRecordAttendance: boolean;
  canUpdateAssignedStages: boolean;
}

export interface AuthUser {
  id: string;
  // false until the person has accepted an invitation or confirmed a sign-up.
  confirmed: boolean;
}

export interface SentInvite {
  userId: string;
  emailSent: boolean;
  // Only when the email was not sent; lets the invitee set up the account.
  inviteLink?: string;
}

export interface InviteStore {
  // Caller's JWT (RLS applies).
  getProjectOwner(projectId: string): Promise<string | null>;
  countStagesInProject(projectId: string, stageIds: string[]): Promise<number>;
  findMember(
    projectId: string,
    userId: string,
  ): Promise<{ id: string; status: MemberStatus } | null>;
  insertMember(
    projectId: string,
    userId: string,
    perms: Permissions,
  ): Promise<string>;
  renewMember(memberId: string, perms: Permissions): Promise<void>;
  deleteMember(memberId: string): Promise<void>;
  replaceAssignments(
    projectId: string,
    memberId: string,
    stageIds: string[],
  ): Promise<void>;
  // Service role (Supabase Auth admin API).
  findAuthUser(email: string): Promise<AuthUser | null>;
  sendInvite(
    email: string,
    fullName: string | undefined,
    redirectTo: string | undefined,
  ): Promise<SentInvite>;
}

export interface InviteContext extends AuthContext {
  email: string;
  store: InviteStore;
}

export interface InviteResponse {
  memberId: string;
  userId: string;
  status: "invited";
  emailSent: boolean;
  existingAccount: boolean;
  inviteLink?: string;
}

export function parseInviteRequest(body: unknown): InviteRequest {
  // deno-lint-ignore no-explicit-any
  const b = body as any;
  const projectId = typeof b?.project_id === "string" ? b.project_id.trim() : "";
  if (!UUID.test(projectId)) {
    throw new AppError("VALIDATION", "A valid project_id is required.");
  }

  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (!email || email.length > EMAIL_MAX || !EMAIL.test(email)) {
    throw new AppError("VALIDATION", "Please enter a valid email address.");
  }

  const fullName = typeof b.full_name === "string" ? b.full_name.trim() : "";
  if (fullName.length > FULL_NAME_MAX) {
    throw new AppError(
      "VALIDATION",
      `The name is too long (maximum ${FULL_NAME_MAX} characters).`,
    );
  }

  if (
    typeof b.can_record_attendance !== "boolean" ||
    typeof b.can_update_assigned_stages !== "boolean"
  ) {
    throw new AppError(
      "VALIDATION",
      "can_record_attendance and can_update_assigned_stages must be true or false.",
    );
  }

  const rawStages = b.stage_ids ?? [];
  if (!Array.isArray(rawStages) || rawStages.length > STAGE_IDS_MAX) {
    throw new AppError(
      "VALIDATION",
      `stage_ids must be a list of at most ${STAGE_IDS_MAX} stages.`,
    );
  }
  const stageIds = [
    ...new Set(
      rawStages.map((s: unknown) => (typeof s === "string" ? s.trim() : "")),
    ),
  ];
  if (stageIds.some((s) => !UUID.test(s))) {
    throw new AppError("VALIDATION", "stage_ids must contain valid stage ids.");
  }
  if (!b.can_update_assigned_stages && stageIds.length > 0) {
    throw new AppError(
      "VALIDATION",
      "Stages can only be assigned when 'Update Assigned Stages' is on.",
    );
  }

  let redirectTo: string | undefined;
  if (b.redirect_to != null && b.redirect_to !== "") {
    try {
      const url = new URL(String(b.redirect_to));
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new Error("protocol");
      }
      redirectTo = url.origin;
    } catch {
      throw new AppError("VALIDATION", "redirect_to must be an http(s) URL.");
    }
  }

  return {
    projectId,
    email,
    fullName: fullName || undefined,
    canRecordAttendance: b.can_record_attendance,
    canUpdateAssignedStages: b.can_update_assigned_stages,
    stageIds,
    redirectTo,
  };
}

export class InviteCrewHandler extends EdgeHandler<InviteContext, InviteResponse> {
  constructor(authenticate: Authenticator<InviteContext>) {
    super(authenticate);
  }

  protected async execute(
    ctx: InviteContext,
    body: unknown,
  ): Promise<InviteResponse> {
    const req = parseInviteRequest(body);
    const { store } = ctx;

    // 1. Owner and stage checks come first, so nobody else can create accounts.
    const ownerId = await store.getProjectOwner(req.projectId);
    if (ownerId !== ctx.userId) {
      throw new AppError(
        "FORBIDDEN",
        "Only the project owner can invite crew leaders.",
      );
    }
    if (req.email === ctx.email.trim().toLowerCase()) {
      throw new AppError(
        "VALIDATION",
        "You cannot invite yourself as a crew leader.",
      );
    }
    if (req.stageIds.length > 0) {
      const found = await store.countStagesInProject(
        req.projectId,
        req.stageIds,
      );
      if (found !== req.stageIds.length) {
        throw new AppError(
          "VALIDATION",
          "One or more selected stages do not belong to this project.",
        );
      }
    }

    // 2. Find or create the invitee's account.
    const perms: Permissions = {
      canRecordAttendance: req.canRecordAttendance,
      canUpdateAssignedStages: req.canUpdateAssignedStages,
    };
    const existing = await store.findAuthUser(req.email);
    if (existing && existing.id === ctx.userId) {
      throw new AppError(
        "VALIDATION",
        "You cannot invite yourself as a crew leader.",
      );
    }
    const member = existing ? await store.findMember(req.projectId, existing.id) : null;
    if (member?.status === "active") {
      throw new AppError(
        "VALIDATION",
        `${req.email} is already a crew leader of this project.`,
      );
    }

    let userId: string;
    let emailSent = false;
    let inviteLink: string | undefined;
    if (existing?.confirmed) {
      // A confirmed account signs in as usual and sees the invitation in the
      // app. No sign-in link is created for an account the owner does not control.
      userId = existing.id;
    } else {
      // New account, or an earlier invitation that was never accepted.
      const sent = await store.sendInvite(
        req.email,
        req.fullName,
        req.redirectTo,
      );
      if (existing && sent.userId !== existing.id) {
        throw new AppError(
          "INTERNAL",
          "Could not create the invitation. Please try again.",
        );
      }
      userId = sent.userId;
      emailSent = sent.emailSent;
      inviteLink = sent.emailSent ? undefined : sent.inviteLink;
    }

    // 3. Membership row and stage assignments.
    let memberId: string;
    let created = false;
    if (member) {
      memberId = member.id;
      await store.renewMember(memberId, perms);
    } else {
      memberId = await store.insertMember(req.projectId, userId, perms);
      created = true;
    }
    try {
      await store.replaceAssignments(
        req.projectId,
        memberId,
        req.canUpdateAssignedStages ? req.stageIds : [],
      );
    } catch (err) {
      // Do not leave a new invitation without the stages the owner chose.
      if (created) await store.deleteMember(memberId).catch(() => {});
      throw err;
    }

    return {
      memberId,
      userId,
      status: "invited",
      emailSent,
      existingAccount: Boolean(existing?.confirmed),
      ...(inviteLink ? { inviteLink } : {}),
    };
  }
}
