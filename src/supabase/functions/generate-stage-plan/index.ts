// Entry point deployed as the Edge Function "generate-stage-plan".
import { GeminiClient } from "../_shared/GeminiClient.ts";
import { authenticateStagePlan } from "../_shared/supabaseStores.ts";
import { GenerateStagePlanHandler } from "./handler.ts";

Deno.serve((req) => {
  // Created per request so a missing GEMINI_API_KEY is reported as a JSON error.
  const handler = new GenerateStagePlanHandler(authenticateStagePlan, {
    generateText: (r) => GeminiClient.fromEnv().generateText(r),
    generateJson: (r, s) => GeminiClient.fromEnv().generateJson(r, s),
  });
  return handler.handle(req);
});
