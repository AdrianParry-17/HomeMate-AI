// Real AIProvider: calls the Gemini REST API (generateContent).
// The key comes from the Edge Function secret GEMINI_API_KEY and never reaches
// the browser (NFR-04). The model comes from GEMINI_MODEL.
import { AIProvider, AIRequest, JsonSchema } from "./AIProvider.ts";
import { AIUnavailableError, AppError } from "./errors.ts";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

type FetchFn = typeof fetch;

export class GeminiClient implements AIProvider {
  private readonly baseUrl = "https://generativelanguage.googleapis.com/v1beta";

  constructor(
    private readonly apiKey: string,
    private readonly model: string = DEFAULT_GEMINI_MODEL,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  static fromEnv(): GeminiClient {
    const key = Deno.env.get("GEMINI_API_KEY");
    if (!key) {
      throw new AppError("INTERNAL", "GEMINI_API_KEY is not set for this function.");
    }
    return new GeminiClient(key, Deno.env.get("GEMINI_MODEL") || DEFAULT_GEMINI_MODEL);
  }

  async generateText(req: AIRequest): Promise<string> {
    return await this.call(req, { temperature: 0.3 });
  }

  async generateJson(req: AIRequest, schema: JsonSchema): Promise<unknown> {
    const text = await this.call(req, {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: schema,
    });
    try {
      return JSON.parse(text);
    } catch {
      throw new AIUnavailableError("The AI returned data in an unexpected format. Please retry.");
    }
  }

  private async call(req: AIRequest, generationConfig: Record<string, unknown>): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), req.timeoutMs);
    let res: Response;
    try {
      res = await this.fetchFn(`${this.baseUrl}/models/${this.model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": this.apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents: [{ role: "user", parts: [{ text: req.user }] }],
          generationConfig,
        }),
        signal: controller.signal,
      });
    } catch (err) {
      if (controller.signal.aborted) {
        throw new AIUnavailableError("The AI did not answer within 20 seconds. Please retry.", "TIMEOUT");
      }
      throw new AIUnavailableError(`Could not reach the AI service (${String(err)}).`);
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      throw this.toAppError(res.status, await res.text().catch(() => ""));
    }

    // deno-lint-ignore no-explicit-any
    const data: any = await res.json().catch(() => null);
    const parts = data?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map((p: { text?: string }) => p.text ?? "").join("").trim()
      : "";
    if (!text) {
      // Empty answer: blocked by Gemini's safety filter or cut off.
      throw new AIUnavailableError("The AI returned an empty answer. Please rephrase or retry.");
    }
    return text;
  }

  private toAppError(status: number, body: string): AppError {
    if (status === 429) {
      return new AIUnavailableError("The AI quota is used up for now. Please retry in a minute.");
    }
    if (status >= 500) {
      console.error(`Gemini HTTP ${status}`);
      return new AIUnavailableError("The AI service is temporarily unavailable. Please retry in a moment.");
    }
    // 400 / 401 / 403 / 404: wrong key, wrong model name or a bad request. This
    // is a configuration problem, so log the provider's message for the team.
    console.error(`Gemini HTTP ${status}: ${body.slice(0, 500)}`);
    return new AIUnavailableError("The AI service could not handle this request. Please retry later.");
  }
}
