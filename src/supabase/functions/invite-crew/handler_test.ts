// invite-crew with MOCKS: an in-memory store instead of Supabase (tables and the
// Auth admin API) and a fake authenticator instead of a real JWT. Data imitates
// TC-ACC-05: owner1 invites newcrew@test.local to P1 with stage S3.
import { assert, assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import { AppError } from "../_shared/errors.ts";
import { CREW_ID, fakeAuth, OWNER_ID, postJson } from "../_shared/test_fixtures.ts";
import {
  AuthUser,
  InviteContext,
  InviteCrewHandler,
  InviteStore,
  MemberStatus,
  parseInviteRequest,
  Permissions,
  SentInvite,
} from "./handler.ts";

const P1 = "00000000-0000-0000-0000-0000000000b1";
const S3 = "00000000-0000-0000-0000-000000000d03";
const S4 = "00000000-0000-0000-0000-000000000d04";
const OTHER_STAGE = "00000000-0000-0000-0000-000000000e01"; // belongs to another project
const NEW_USER = "00000000-0000-0000-0000-0000000000c9";

interface Member {
  id: string;
  projectId: string;
  userId: string;
  status: MemberStatus;
  perms: Permissions;
}

class FakeInviteStore implements InviteStore {
  users = new Map<string, AuthUser>(); // email -> account
  members: Member[] = [];
  assignments = new Map<string, string[]>(); // memberId -> stage ids
  invitesSent: string[] = [];
  emailWorks = true;
  failAssignments = false;
  calls: string[] = [];

  getProjectOwner(projectId: string): Promise<string | null> {
    return Promise.resolve(projectId === P1 ? OWNER_ID : null);
  }
  countStagesInProject(
    _projectId: string,
    stageIds: string[],
  ): Promise<number> {
    return Promise.resolve(stageIds.filter((s) => s === S3 || s === S4).length);
  }
  findMember(projectId: string, userId: string) {
    const m = this.members.find((x) => x.projectId === projectId && x.userId === userId);
    return Promise.resolve(m ? { id: m.id, status: m.status } : null);
  }
  insertMember(
    projectId: string,
    userId: string,
    perms: Permissions,
  ): Promise<string> {
    const id = `m${this.members.length + 1}`;
    this.members.push({ id, projectId, userId, status: "invited", perms });
    return Promise.resolve(id);
  }
  renewMember(memberId: string, perms: Permissions): Promise<void> {
    const m = this.members.find((x) => x.id === memberId)!;
    m.status = "invited";
    m.perms = perms;
    this.calls.push("renew");
    return Promise.resolve();
  }
  deleteMember(memberId: string): Promise<void> {
    this.members = this.members.filter((x) => x.id !== memberId);
    this.calls.push("delete");
    return Promise.resolve();
  }
  replaceAssignments(
    _projectId: string,
    memberId: string,
    stageIds: string[],
  ): Promise<void> {
    if (this.failAssignments) {
      return Promise.reject(
        new AppError("INTERNAL", "Could not save the stage assignments."),
      );
    }
    this.assignments.set(memberId, stageIds);
    return Promise.resolve();
  }
  findAuthUser(email: string): Promise<AuthUser | null> {
    this.calls.push("findAuthUser");
    return Promise.resolve(this.users.get(email) ?? null);
  }
  sendInvite(email: string): Promise<SentInvite> {
    this.calls.push("sendInvite");
    const id = this.users.get(email)?.id ?? NEW_USER;
    this.users.set(email, { id, confirmed: false });
    if (this.emailWorks) {
      this.invitesSent.push(email);
      return Promise.resolve({ userId: id, emailSent: true });
    }
    return Promise.resolve({
      userId: id,
      emailSent: false,
      inviteLink: "https://example.test/verify?token=abc",
    });
  }
}

function setup(
  caller: { userId: string; email: string } = {
    userId: OWNER_ID,
    email: "owner1@test.local",
  },
) {
  const store = new FakeInviteStore();
  store.users.set("owner1@test.local", { id: OWNER_ID, confirmed: true });
  store.users.set("crew1@test.local", { id: CREW_ID, confirmed: true });
  const ctx: InviteContext = { ...caller, store };
  return { store, handler: new InviteCrewHandler(fakeAuth(ctx)) };
}

const body = (over: Record<string, unknown> = {}) => ({
  project_id: P1,
  email: "NewCrew@Test.local ",
  full_name: "Tho Moi",
  can_record_attendance: true,
  can_update_assigned_stages: true,
  stage_ids: [S3],
  redirect_to: "https://homemateai.vercel.app/login?x=1",
  ...over,
});

async function call(handler: InviteCrewHandler, b: unknown) {
  const res = await handler.handle(postJson(b));
  return { status: res.status, json: await res.json() };
}

Deno.test("TC-ACC-05: invites a new crew leader by email with both permissions and S3", async () => {
  const { store, handler } = setup();
  const { status, json } = await call(handler, body());
  assertEquals(status, 200);
  assertEquals(json, {
    memberId: "m1",
    userId: NEW_USER,
    status: "invited",
    emailSent: true,
    existingAccount: false,
  });
  assertEquals(store.invitesSent, ["newcrew@test.local"]);
  assertEquals(store.members[0], {
    id: "m1",
    projectId: P1,
    userId: NEW_USER,
    status: "invited",
    perms: { canRecordAttendance: true, canUpdateAssignedStages: true },
  });
  assertEquals(store.assignments.get("m1"), [S3]);
});

Deno.test("returns a link to share when the invitation email cannot be sent", async () => {
  const { store, handler } = setup();
  store.emailWorks = false;
  const { status, json } = await call(handler, body());
  assertEquals(status, 200);
  assertFalse(json.emailSent);
  assertEquals(json.inviteLink, "https://example.test/verify?token=abc");
  assertEquals(store.members.length, 1);
});

Deno.test("an existing confirmed account gets the invitation in the app, with no email or link", async () => {
  const { store, handler } = setup();
  const { status, json } = await call(
    handler,
    body({ email: "crew1@test.local", stage_ids: [] }),
  );
  assertEquals(status, 200);
  assertEquals(json.userId, CREW_ID);
  assert(json.existingAccount);
  assertFalse(json.emailSent);
  assertEquals(json.inviteLink, undefined);
  assertFalse(store.calls.includes("sendInvite"));
  assertEquals(store.members[0].status, "invited");
});

Deno.test("inviting again renews a pending invitation, resends it and replaces the stages", async () => {
  const { store, handler } = setup();
  await call(handler, body());
  const { status, json } = await call(
    handler,
    body({ can_record_attendance: false, stage_ids: [S4] }),
  );
  assertEquals(status, 200);
  assertEquals(json.memberId, "m1");
  assertEquals(store.members.length, 1);
  assertEquals(store.members[0].perms.canRecordAttendance, false);
  assertEquals(store.assignments.get("m1"), [S4]);
  assertEquals(store.invitesSent.length, 2);
});

Deno.test("a revoked crew leader can be invited again", async () => {
  const { store, handler } = setup();
  store.members.push({
    id: "m9",
    projectId: P1,
    userId: CREW_ID,
    status: "revoked",
    perms: { canRecordAttendance: false, canUpdateAssignedStages: false },
  });
  const { status, json } = await call(
    handler,
    body({ email: "crew1@test.local" }),
  );
  assertEquals(status, 200);
  assertEquals(json.memberId, "m9");
  assertEquals(store.members[0].status, "invited");
  assert(store.calls.includes("renew"));
});

Deno.test("refuses an email that is already an active crew leader of the project", async () => {
  const { store, handler } = setup();
  store.members.push({
    id: "m9",
    projectId: P1,
    userId: CREW_ID,
    status: "active",
    perms: { canRecordAttendance: true, canUpdateAssignedStages: false },
  });
  const { status, json } = await call(
    handler,
    body({ email: "crew1@test.local" }),
  );
  assertEquals(status, 400);
  assertStringIncludes(json.error.message, "already a crew leader");
  assertEquals(store.members[0].status, "active");
});

Deno.test("only the owner can invite (403), before any account is looked up or created", async () => {
  const { store, handler } = setup({
    userId: CREW_ID,
    email: "crew1@test.local",
  });
  const { status, json } = await call(handler, body());
  assertEquals(status, 403);
  assertEquals(json.error.code, "FORBIDDEN");
  assertEquals(store.calls, []);
  assertEquals(store.members.length, 0);
});

Deno.test("the owner cannot invite themselves", async () => {
  const { store, handler } = setup();
  const { status, json } = await call(
    handler,
    body({ email: "OWNER1@test.local" }),
  );
  assertEquals(status, 400);
  assertStringIncludes(json.error.message, "yourself");
  assertEquals(store.calls, []);
});

Deno.test("refuses stages from another project before creating the account", async () => {
  const { store, handler } = setup();
  const { status, json } = await call(
    handler,
    body({ stage_ids: [S3, OTHER_STAGE] }),
  );
  assertEquals(status, 400);
  assertStringIncludes(json.error.message, "do not belong");
  assertEquals(store.calls, []);
});

Deno.test("removes a new invitation if its stage assignments cannot be saved", async () => {
  const { store, handler } = setup();
  store.failAssignments = true;
  const { status } = await call(handler, body());
  assertEquals(status, 500);
  assertEquals(store.members, []);
  assert(store.calls.includes("delete"));
});

Deno.test("an unauthenticated request gets 401", async () => {
  const handler = new InviteCrewHandler(
    fakeAuth<InviteContext>(
      new AppError("UNAUTHORIZED", "Please sign in again."),
    ),
  );
  const { status, json } = await call(handler, body());
  assertEquals(status, 401);
  assertEquals(json.error.code, "UNAUTHORIZED");
});

Deno.test("parseInviteRequest normalises the email, removes duplicate stages and keeps only the redirect origin", () => {
  const r = parseInviteRequest(body({ stage_ids: [S3, S3], full_name: "  " }));
  assertEquals(r.email, "newcrew@test.local");
  assertEquals(r.stageIds, [S3]);
  assertEquals(r.fullName, undefined);
  assertEquals(r.redirectTo, "https://homemateai.vercel.app");
});

Deno.test("parseInviteRequest rejects invalid input", () => {
  const bad: [Record<string, unknown>, string][] = [
    [{ project_id: "p1" }, "project_id"],
    [{ email: "not-an-email" }, "valid email"],
    [{ email: "a".repeat(250) + "@x.vn" }, "valid email"],
    [{ full_name: "x".repeat(101) }, "too long"],
    [{ can_record_attendance: "yes" }, "true or false"],
    [{ stage_ids: "S3" }, "list"],
    [{ stage_ids: ["S3"] }, "valid stage ids"],
    [{ can_update_assigned_stages: false }, "only be assigned"],
    [{ redirect_to: "javascript:alert(1)" }, "http(s)"],
  ];
  for (const [over, message] of bad) {
    let err: unknown;
    try {
      parseInviteRequest(body(over));
    } catch (e) {
      err = e;
    }
    assert(err instanceof AppError, JSON.stringify(over));
    assertEquals(err.code, "VALIDATION");
    assertStringIncludes(err.message, message);
  }
});
