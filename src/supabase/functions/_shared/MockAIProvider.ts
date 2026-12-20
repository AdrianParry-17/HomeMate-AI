// Test double for AIProvider (ADR-005). Returns canned output, records every
// request so tests can inspect exactly what would have been sent to the AI,
// and can simulate failures without spending Gemini quota.
import { AIProvider, AIRequest, JsonSchema } from "./AIProvider.ts";
import { AIUnavailableError } from "./errors.ts";

export type MockFailure = "none" | "timeout" | "unavailable";

export class MockAIProvider implements AIProvider {
  readonly requests: AIRequest[] = [];

  constructor(
    private readonly output: { text?: string; json?: unknown } = {},
    private readonly failure: MockFailure = "none",
  ) {}

  generateText(req: AIRequest): Promise<string> {
    this.requests.push(req);
    this.maybeFail();
    return Promise.resolve(this.output.text ?? "Mock answer.");
  }

  generateJson(req: AIRequest, _schema: JsonSchema): Promise<unknown> {
    this.requests.push(req);
    this.maybeFail();
    return Promise.resolve(this.output.json ?? {});
  }

  private maybeFail(): void {
    if (this.failure === "timeout") {
      throw new AIUnavailableError("The AI did not answer within 20 seconds. Please retry.", "TIMEOUT");
    }
    if (this.failure === "unavailable") {
      throw new AIUnavailableError("The AI service is temporarily unavailable. Please retry in a moment.");
    }
  }
}
