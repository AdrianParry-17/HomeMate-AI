// Entry point deployed as the Edge Function "ask-assistant".
import { GeminiClient } from "../_shared/GeminiClient.ts";
import { authenticateAssistant } from "../_shared/supabaseStores.ts";
import { AskAssistantHandler } from "./handler.ts";

Deno.serve((req) => {
  // Created per request so a missing GEMINI_API_KEY is reported as a JSON error.
  const handler = new AskAssistantHandler(authenticateAssistant, {
    generateText: (r) => GeminiClient.fromEnv().generateText(r),
    generateJson: (r, s) => GeminiClient.fromEnv().generateJson(r, s),
  });
  return handler.handle(req);
});
