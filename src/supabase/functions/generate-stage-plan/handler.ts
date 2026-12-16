// UC-06 / F02: returns an AI stage plan draft. Nothing is written to the
// database (ADR-003); the owner edits the draft and saves it with the RPC
// confirm_stage_plan.
import { AIProvider } from "../_shared/AIProvider.ts";
import { Authenticator, EdgeHandler } from "../_shared/EdgeHandler.ts";
import { AppError } from "../_shared/errors.ts";
import { PiiSanitizer } from "../_shared/PiiSanitizer.ts";
import { PlanInput, PromptBuilder, STAGE_PLAN_SCHEMA } from "../_shared/PromptBuilder.ts";
import { STAGE_PLAN_DISCLAIMER } from "../_shared/SafetyPolicy.ts";
import { isIsoDate, StageDraft, StagePlanValidator } from "../_shared/StagePlanValidator.ts";
import { StagePlanContext } from "../_shared/stores.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MILESTONES_NOTE_MAX = 1000;

export interface StagePlanResponse {
  drafts: StageDraft[];
  disclaimer: string;
}

export function parsePlanRequest(body: unknown): { projectId: string; input: PlanInput } {
  // deno-lint-ignore no-explicit-any
  const b = body as any;
  const projectId = typeof b?.projectId === "string" ? b.projectId.trim() : "";
  if (!UUID.test(projectId)) throw new AppError("VALIDATION", "A valid projectId is required.");

  if (b.projectType !== "new_build" && b.projectType !== "renovation") {
    throw new AppError("VALIDATION", "projectType must be new_build or renovation.");
  }
  if (!isIsoDate(b.startDate)) {
    throw new AppError("VALIDATION", "startDate must be a valid date (YYYY-MM-DD).");
  }
  const floorCount = b.floorCount == null ? undefined : Number(b.floorCount);
  if (floorCount !== undefined && (!Number.isInteger(floorCount) || floorCount < 1 || floorCount > 20)) {
    throw new AppError("VALIDATION", "floorCount must be an integer between 1 and 20.");
  }
  const floorAreaM2 = b.floorAreaM2 == null ? undefined : Number(b.floorAreaM2);
  if (
    floorAreaM2 !== undefined &&
    (!Number.isFinite(floorAreaM2) || floorAreaM2 <= 0 || floorAreaM2 > 999999.99)
  ) {
    throw new AppError("VALIDATION", "floorAreaM2 must be greater than 0 and at most 999,999.99.");
  }
  const note = typeof b.milestonesNote === "string" ? b.milestonesNote.trim() : "";
  if (note.length > MILESTONES_NOTE_MAX) {
    throw new AppError("VALIDATION", `The note is too long (maximum ${MILESTONES_NOTE_MAX} characters).`);
  }

  return {
    projectId,
    input: {
      projectType: b.projectType,
      floorCount,
      floorAreaM2,
      startDate: b.startDate,
      milestonesNote: note || undefined,
    },
  };
}

export class GenerateStagePlanHandler extends EdgeHandler<StagePlanContext, StagePlanResponse> {
  private readonly sanitizer = new PiiSanitizer();
  private readonly prompts = new PromptBuilder();
  private readonly validator = new StagePlanValidator();

  constructor(authenticate: Authenticator<StagePlanContext>, private readonly ai: AIProvider) {
    super(authenticate);
  }

  protected async execute(ctx: StagePlanContext, body: unknown): Promise<StagePlanResponse> {
    const { projectId, input } = parsePlanRequest(body);

    // Only the owner plans stages (FR-13); crew leaders and outsiders are refused.
    if (!(await ctx.store.isProjectOwner(projectId, ctx.userId))) {
      throw new AppError("FORBIDDEN", "Only the project owner can generate a stage plan.");
    }

    const safeInput: PlanInput = {
      ...input,
      milestonesNote: input.milestonesNote ? this.sanitizer.sanitize(input.milestonesNote) : undefined,
    };
    const raw = await this.ai.generateJson(
      this.prompts.buildStagePlanPrompt(safeInput),
      STAGE_PLAN_SCHEMA,
    );
    const drafts = this.validator.validate(raw).map((d) => ({
      ...d,
      name: this.sanitizer.sanitize(d.name),
      keyTasks: d.keyTasks.map((t) => this.sanitizer.sanitize(t)),
    }));
    return { drafts, disclaimer: STAGE_PLAN_DISCLAIMER };
  }
}
