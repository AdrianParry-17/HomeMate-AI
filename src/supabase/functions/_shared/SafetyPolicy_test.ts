import { assert, assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import { ASSISTANT_DISCLAIMER, SafetyPolicy } from "./SafetyPolicy.ts";

const policy = new SafetyPolicy();

Deno.test("detects structural and legal certification requests (UC-10 E1, TC-F04-10)", () => {
  assert(policy.isCertificationRequest("Can I remove this column on floor 2?"));
  assert(policy.isCertificationRequest("Is it OK to reduce rebar in the slab?"));
  assert(policy.isCertificationRequest("Tôi có thể đập cột chịu lực không?"));
  assert(policy.isCertificationRequest("toi co the dap cot chiu luc khong")); // no accents
  assertFalse(policy.isCertificationRequest("How much did I spend on cement?"));
});

Deno.test("refusal answers in the language of the question and carries the disclaimer", () => {
  const vi = policy.refusal("Tôi có thể đập cột không?");
  assert(vi.isRefusal);
  assertStringIncludes(vi.answer, "kỹ sư kết cấu");
  assertEquals(vi.disclaimer, ASSISTANT_DISCLAIMER);

  const en = policy.refusal("Can I remove this column?");
  assertStringIncludes(en.answer, "licensed structural engineer");
});

Deno.test("attachDisclaimer always adds the disclaimer (FR-23, BR-12)", () => {
  const a = policy.attachDisclaimer("  Answer.  ", ["Construction stages"]);
  assertEquals(a, {
    answer: "Answer.",
    disclaimer: ASSISTANT_DISCLAIMER,
    isRefusal: false,
    missingRecords: ["Construction stages"],
  });
});
