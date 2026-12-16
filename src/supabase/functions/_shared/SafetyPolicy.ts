import { detectLanguage } from "./language.ts";

// FR-23, BR-12, UC-10 E1: every AI answer and draft carries a limitation, and
// requests for structural or legal certification are refused without calling
// the AI. The texts match the Web App (aiAssistantService / mockAiSchedule).
export const ASSISTANT_DISCLAIMER =
  "AI can make mistakes. Verify important construction details with your structural engineer.";

export const STAGE_PLAN_DISCLAIMER =
  "AI-generated stage plan is an editable draft only and does not constitute structural or engineering advice. Verify key details with a licensed engineer before confirming.";

// Same keyword list as the Web App's isStructuralOrLegalCertificationQuestion.
const CERTIFICATION_KEYWORDS = [
  "load-bearing",
  "load bearing",
  "remove this column",
  "remove column",
  "remove beam",
  "reduce rebar",
  "rebar diameter",
  "structural calculation",
  "structural safety",
  "certify",
  "certification",
  "building permit",
  "legal approval",
  "cột chịu lực",
  "đập cột",
  "cắt dầm",
  "giảm thép",
  "chịu tải",
  "cấp phép xây dựng",
  // The same requests typed without Vietnamese accents.
  "cot chiu luc",
  "dap cot",
  "cat dam",
  "giam thep",
  "chiu tai",
  "cap phep xay dung",
];

export interface AIAnswer {
  answer: string;
  disclaimer: string;
  isRefusal: boolean;
  missingRecords: string[];
}

export class SafetyPolicy {
  readonly DISCLAIMER = ASSISTANT_DISCLAIMER;

  isCertificationRequest(question: string): boolean {
    const q = question.toLowerCase();
    return CERTIFICATION_KEYWORDS.some((kw) => q.includes(kw));
  }

  // Answered without the AI, in the language of the question.
  refusal(question: string): AIAnswer {
    const answer = detectLanguage(question) === "Vietnamese"
      ? "HomeMate AI không thể phê duyệt thay đổi kết cấu hoặc xác nhận pháp lý. Việc dỡ bỏ hay thay đổi cột, dầm, thép chịu lực có thể gây sập công trình. Hãy mời kỹ sư kết cấu có chứng chỉ khảo sát tại chỗ trước khi thực hiện."
      : "HomeMate AI cannot approve structural changes or provide legal certification. Removing or altering columns, beams or rebar can cause structural failure. Please ask a licensed structural engineer to assess the site before making any change.";
    return this.attachDisclaimer(answer, [], true);
  }

  attachDisclaimer(answer: string, missingRecords: string[] = [], isRefusal = false): AIAnswer {
    return { answer: answer.trim(), disclaimer: this.DISCLAIMER, isRefusal, missingRecords };
  }
}
