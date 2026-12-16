// UC-10 / F04: answers an owner's question about one project.
// Flow: owner check + snapshot (RPC) -> certification refusal -> sanitize ->
// bound to 2,000 tokens -> AI -> disclaimer -> save the exchange.
import { AIProvider } from "../_shared/AIProvider.ts";
import { Authenticator, EdgeHandler } from "../_shared/EdgeHandler.ts";
import { AppError } from "../_shared/errors.ts";
import { PiiSanitizer } from "../_shared/PiiSanitizer.ts";
import { DEFAULT_MAX_TOKENS, ProjectContextBuilder } from "../_shared/ProjectContextBuilder.ts";
import { PromptBuilder } from "../_shared/PromptBuilder.ts";
import { AIAnswer, SafetyPolicy } from "../_shared/SafetyPolicy.ts";
import { AssistantContext } from "../_shared/stores.ts";

export const MAX_QUESTION_LENGTH = 2000; // same limit as the Web App
const CHAT_CONTENT_MAX = 8000; // ai_chat_messages.content check constraint
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Question {
  projectId: string;
  question: string;
}

export function parseQuestion(body: unknown): Question {
  // deno-lint-ignore no-explicit-any
  const b = body as any;
  const projectId = typeof b?.projectId === "string" ? b.projectId.trim() : "";
  const question = typeof b?.question === "string" ? b.question.trim() : "";
  if (!UUID.test(projectId)) throw new AppError("VALIDATION", "A valid projectId is required.");
  if (!question) throw new AppError("VALIDATION", "Please enter a question before sending.");
  if (question.length > MAX_QUESTION_LENGTH) {
    throw new AppError(
      "VALIDATION",
      `Question is too long (maximum ${MAX_QUESTION_LENGTH} characters).`,
    );
  }
  // Anything else the client sends (context, history) is ignored on purpose:
  // the context is always rebuilt on the server (ADR-004).
  return { projectId, question };
}

export class AskAssistantHandler extends EdgeHandler<AssistantContext, AIAnswer> {
  private readonly sanitizer = new PiiSanitizer();
  private readonly prompts = new PromptBuilder();
  private readonly safety = new SafetyPolicy();

  constructor(authenticate: Authenticator<AssistantContext>, private readonly ai: AIProvider) {
    super(authenticate);
  }

  protected async execute(ctx: AssistantContext, body: unknown): Promise<AIAnswer> {
    const { projectId, question } = parseQuestion(body);

    // Owner check happens inside the RPC; crew leaders get FORBIDDEN.
    const snapshot = await ctx.store.getProjectContext(projectId);
    const cleanQuestion = this.sanitizer.sanitize(question);

    let result: AIAnswer;
    if (this.safety.isCertificationRequest(cleanQuestion)) {
      // UC-10 E1: refused without calling the AI.
      result = this.safety.refusal(cleanQuestion);
    } else {
      const context = ProjectContextBuilder.fromSnapshot(snapshot)
        .sanitize(this.sanitizer)
        .limitTokens(DEFAULT_MAX_TOKENS)
        .build();
      const answer = await this.ai.generateText(
        this.prompts.buildQuestionPrompt(context, cleanQuestion),
      );
      result = this.safety.attachDisclaimer(
        this.sanitizer.sanitize(answer),
        context.missingRecords,
      );
    }

    const stored = `${result.answer}\n\n${result.disclaimer}`.slice(0, CHAT_CONTENT_MAX);
    await ctx.store.saveExchange(projectId, ctx.userId, cleanQuestion, stored);
    return result;
  }
}
