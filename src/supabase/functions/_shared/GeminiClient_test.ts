// GeminiClient is tested with a fake fetch: no network, no API key, no quota.
import { assertEquals, assertRejects } from "@std/assert";
import { AIUnavailableError } from "./errors.ts";
import { GeminiClient } from "./GeminiClient.ts";

const req = { system: "rules", user: "question", timeoutMs: 50 };

function fakeFetch(status: number, body: unknown, seen?: { url?: string; init?: RequestInit }): typeof fetch {
  return ((url: string, init?: RequestInit) => {
    if (seen) {
      seen.url = url;
      seen.init = init;
    }
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  }) as typeof fetch;
}

const ok = (text: string) => ({ candidates: [{ content: { parts: [{ text }] } }] });

Deno.test("sends the key in a header, never in the URL, and returns the text", async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const client = new GeminiClient("secret-key", "gemini-test", fakeFetch(200, ok("Hello"), seen));
  assertEquals(await client.generateText(req), "Hello");
  assertEquals(
    seen.url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent",
  );
  assertEquals((seen.init?.headers as Record<string, string>)["x-goog-api-key"], "secret-key");
});

Deno.test("parses JSON output", async () => {
  const client = new GeminiClient("k", "m", fakeFetch(200, ok('{"stages":[]}')));
  assertEquals(await client.generateJson(req, {}), { stages: [] });
});

Deno.test("maps 429, 5xx, bad JSON and empty answers to AIUnavailableError (ADR-005)", async () => {
  for (const [status, body] of [[429, {}], [503, {}], [400, {}], [200, ok("")], [200, {}]] as const) {
    const client = new GeminiClient("k", "m", fakeFetch(status, body));
    await assertRejects(() => client.generateText(req), AIUnavailableError, undefined, String(status));
  }
  const notJson = new GeminiClient("k", "m", fakeFetch(200, ok("not json")));
  await assertRejects(() => notJson.generateJson(req, {}), AIUnavailableError);
});

Deno.test("stops waiting after the timeout and reports TIMEOUT (NFR-02)", async () => {
  const hanging = ((_url: string, init?: RequestInit) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    })) as typeof fetch;
  const client = new GeminiClient("k", "m", hanging);
  const err = await assertRejects(() => client.generateText(req), AIUnavailableError);
  assertEquals(err.code, "TIMEOUT");
});
