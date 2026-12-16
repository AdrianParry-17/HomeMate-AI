// ADR-005: the only way the Edge Functions talk to an AI model.
// GeminiClient is the real adapter; MockAIProvider is the test double.
export interface AIRequest {
  system: string; // instructions (rules, output format)
  user: string; // the data and the question or planning input
  timeoutMs: number;
}

// JSON schema in the OpenAPI subset that Gemini accepts for responseSchema.
export type JsonSchema = Record<string, unknown>;

export interface AIProvider {
  generateText(req: AIRequest): Promise<string>;
  generateJson(req: AIRequest, schema: JsonSchema): Promise<unknown>;
}

export const AI_TIMEOUT_MS = 20_000; // NFR-02
