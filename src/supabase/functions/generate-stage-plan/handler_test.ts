// generate-stage-plan with MOCKS: MockAIProvider returns a canned plan, an
// in-memory store answers the owner check, and authentication is faked.
import { assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import { MockAIProvider } from "../_shared/MockAIProvider.ts";
import { STAGE_PLAN_DISCLAIMER } from "../_shared/SafetyPolicy.ts";
import { StagePlanContext, StagePlanStore } from "../_shared/stores.ts";
import { CREW_ID, fakeAuth, OWNER_ID, P3_ID, postJson } from "../_shared/test_fixtures.ts";
import { GenerateStagePlanHandler } from "./handler.ts";

// The store can only answer "is this the owner?": it has no write method, so the
// function cannot save anything (ADR-003, UC-06 E3).
const store: StagePlanStore = {
  isProjectOwner: (_projectId, userId) => Promise.resolve(userId === OWNER_ID),
};

const MOCK_PLAN = {
  stages: [
    {
      name: "Demolition & site clearing",
      planned_start_date: "2027-01-04",
      planned_end_date: "2027-01-12",
      key_tasks: ["Protect neighbouring walls", "Clear debris"],
    },
    {
      name: "Plumbing & electrical",
      planned_start_date: "2027-01-13",
      planned_end_date: "2027-02-05",
      key_tasks: ["Replace pipes", "Call 0912 345 678 for wiring"],
    },
  ],
};

const request = {
  projectId: P3_ID,
  projectType: "renovation",
  floorCount: 2,
  floorAreaM2: 90,
  startDate: "2027-01-04",
  milestonesNote: "Finish before Tết. Contact: tho.test@example.com",
};

function setup(userId = OWNER_ID, ai = new MockAIProvider({ json: MOCK_PLAN })) {
  const ctx: StagePlanContext = { userId, store };
  return { ai, handler: new GenerateStagePlanHandler(fakeAuth(ctx), ai) };
}

Deno.test("returns the draft with its disclaimer (FR-13, ADR-003)", async () => {
  const { handler } = setup();
  const res = await handler.handle(postJson(request));
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.disclaimer, STAGE_PLAN_DISCLAIMER);
  assertEquals(body.drafts.length, 2);
  assertEquals(body.drafts[0].name, "Demolition & site clearing");
  assertEquals(body.drafts[1].sequenceOrder, 2);
  assertFalse(JSON.stringify(body).includes("0912 345 678")); // AI output is sanitized too
});

Deno.test("the owner's note is sanitized before it reaches the AI (ADR-006)", async () => {
  const { ai, handler } = setup();
  await handler.handle(postJson(request));
  const sent = ai.requests[0].user;
  assertFalse(sent.includes("tho.test@example.com"));
  assertStringIncludes(sent, "Finish before Tết.");
  assertStringIncludes(sent, "Start date: 2027-01-04");
});

Deno.test("only the owner can generate a plan", async () => {
  const { ai, handler } = setup(CREW_ID);
  const res = await handler.handle(postJson(request));
  assertEquals(res.status, 403);
  assertEquals(ai.requests.length, 0);
  await res.body?.cancel();
});

Deno.test("an invalid AI plan becomes a retryable error, not a draft (R03)", async () => {
  const { handler } = setup(
    OWNER_ID,
    new MockAIProvider({
      json: { stages: [{ name: "S", planned_start_date: "2027-02-01", planned_end_date: "2027-01-01" }] },
    }),
  );
  const res = await handler.handle(postJson(request));
  assertEquals(res.status, 503);
  assertEquals((await res.json()).error.code, "AI_UNAVAILABLE");
});

Deno.test("AI timeout returns 504 TIMEOUT (UC-06 E1, NFR-02)", async () => {
  const { handler } = setup(OWNER_ID, new MockAIProvider({}, "timeout"));
  const res = await handler.handle(postJson(request));
  assertEquals(res.status, 504);
  assertEquals((await res.json()).error.code, "TIMEOUT");
});

Deno.test("rejects invalid planning input with 400", async () => {
  const { handler } = setup();
  for (
    const patch of [
      { projectType: "villa" },
      { startDate: "04/01/2027" },
      { floorCount: 0 },
      { floorCount: 21 },
      { floorAreaM2: -5 },
      { milestonesNote: "x".repeat(1001) },
    ]
  ) {
    const res = await handler.handle(postJson({ ...request, ...patch }));
    assertEquals(res.status, 400, JSON.stringify(patch).slice(0, 40));
    await res.body?.cancel();
  }
});
