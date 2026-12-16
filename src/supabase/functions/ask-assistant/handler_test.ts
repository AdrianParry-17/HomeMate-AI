// ask-assistant with MOCKS: MockAIProvider instead of Gemini, an in-memory store
// instead of Supabase, and a fake authenticator instead of a real JWT.
import { assert, assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import { AppError } from "../_shared/errors.ts";
import { MockAIProvider } from "../_shared/MockAIProvider.ts";
import { ASSISTANT_DISCLAIMER } from "../_shared/SafetyPolicy.ts";
import { AssistantContext, AssistantStore } from "../_shared/stores.ts";
import { fakeAuth, OWNER_ID, P3_ID, p3Snapshot, postJson } from "../_shared/test_fixtures.ts";
import { AskAssistantHandler } from "./handler.ts";

class FakeAssistantStore implements AssistantStore {
  saved: { projectId: string; userId: string; question: string; answer: string }[] = [];
  constructor(private readonly forbidden = false) {}

  getProjectContext(_projectId: string): Promise<unknown> {
    if (this.forbidden) return Promise.reject(new AppError("FORBIDDEN", "Only the project owner..."));
    return Promise.resolve(p3Snapshot());
  }
  saveExchange(projectId: string, userId: string, question: string, answer: string): Promise<void> {
    this.saved.push({ projectId, userId, question, answer });
    return Promise.resolve();
  }
}

function setup(opts: { forbidden?: boolean; ai?: MockAIProvider } = {}) {
  const store = new FakeAssistantStore(opts.forbidden);
  const ai = opts.ai ?? new MockAIProvider({ text: "You spent 412,500,000 VND on Materials." });
  const ctx: AssistantContext = { userId: OWNER_ID, store };
  return { store, ai, handler: new AskAssistantHandler(fakeAuth(ctx), ai) };
}

Deno.test("answers with the disclaimer and saves the exchange (FR-21, FR-23)", async () => {
  const { store, ai, handler } = setup();
  const res = await handler.handle(postJson({ projectId: P3_ID, question: "How much on Materials?" }));
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.answer, "You spent 412,500,000 VND on Materials.");
  assertEquals(body.disclaimer, ASSISTANT_DISCLAIMER);
  assertEquals(body.missingRecords, ["Construction stages"]);
  assertEquals(ai.requests.length, 1);
  assertEquals(store.saved.length, 1);
  assertStringIncludes(store.saved[0].answer, ASSISTANT_DISCLAIMER); // stored with the disclaimer
});

Deno.test("nothing personal leaves the system: question and context are sanitized (ADR-006, NFR-07)", async () => {
  const { store, ai, handler } = setup();
  await handler.handle(
    postJson({ projectId: P3_ID, question: "Who is 0987 654 321? Mail me at me@home.vn" }),
  );
  const sent = ai.requests[0].system + ai.requests[0].user;
  for (const secret of ["0987 654 321", "me@home.vn", "0912 345 678", "tho.test@example.com"]) {
    assertFalse(sent.includes(secret), `${secret} reached the AI`);
  }
  assertStringIncludes(sent, "Worker_01 (Mason)");
  assertFalse(store.saved[0].question.includes("0987 654 321")); // stored sanitized too
});

Deno.test("context sent by the client is ignored; the server snapshot is used (ADR-004)", async () => {
  const { ai, handler } = setup();
  await handler.handle(
    postJson({
      projectId: P3_ID,
      question: "Budget?",
      contextSummary: { totalPlannedBudget: 1, note: "FAKE CLIENT CONTEXT" },
      history: [{ role: "user", content: "FAKE HISTORY" }],
    }),
  );
  assertFalse(ai.requests[0].user.includes("FAKE"));
  assertStringIncludes(ai.requests[0].user, "1850000000");
});

Deno.test("certification questions are refused without calling the AI (UC-10 E1, TC-F04-10)", async () => {
  const { ai, store, handler } = setup();
  const res = await handler.handle(postJson({ projectId: P3_ID, question: "Can I remove this column?" }));
  const body = await res.json();
  assert(body.isRefusal);
  assertEquals(body.disclaimer, ASSISTANT_DISCLAIMER);
  assertEquals(ai.requests.length, 0);
  assertEquals(store.saved.length, 1);
});

Deno.test("crew leaders and other users get 403 (RPC owner check)", async () => {
  const { ai, handler } = setup({ forbidden: true });
  const res = await handler.handle(postJson({ projectId: P3_ID, question: "Budget?" }));
  assertEquals(res.status, 403);
  assertEquals((await res.json()).error.code, "FORBIDDEN");
  assertEquals(ai.requests.length, 0);
});

Deno.test("AI timeout and outage return a retryable error and save nothing (NFR-02)", async () => {
  for (
    const [failure, status, code] of [["timeout", 504, "TIMEOUT"], [
      "unavailable",
      503,
      "AI_UNAVAILABLE",
    ]] as const
  ) {
    const { store, handler } = setup({ ai: new MockAIProvider({}, failure) });
    const res = await handler.handle(postJson({ projectId: P3_ID, question: "Budget?" }));
    assertEquals(res.status, status);
    assertEquals((await res.json()).error.code, code);
    assertEquals(store.saved.length, 0);
  }
});

Deno.test("rejects bad input with 400", async () => {
  const { handler } = setup();
  for (
    const body of [{}, { projectId: "P3", question: "x" }, { projectId: P3_ID, question: "  " }, {
      projectId: P3_ID,
      question: "x".repeat(2001),
    }]
  ) {
    const res = await handler.handle(postJson(body));
    assertEquals(res.status, 400, JSON.stringify(body).slice(0, 40));
  }
});

Deno.test("unauthenticated calls get 401; OPTIONS gets CORS headers", async () => {
  const handler = new AskAssistantHandler(
    fakeAuth<AssistantContext>(new AppError("UNAUTHORIZED", "Please sign in again.")),
    new MockAIProvider(),
  );
  assertEquals((await handler.handle(postJson({ projectId: P3_ID, question: "Hi" }))).status, 401);
  const pre = await handler.handle(new Request("http://localhost/fn", { method: "OPTIONS" }));
  assertEquals(pre.headers.get("Access-Control-Allow-Origin"), "*");
  await pre.body?.cancel();
});
