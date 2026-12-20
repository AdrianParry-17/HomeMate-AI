// Calls the real AI Edge Functions (ask-assistant, generate-stage-plan) and
// reads / clears the saved chat history. The server builds the project
// context itself (ADR-004), so the app sends only the project and the question.
import { functionsUrl, publicAnonKey, supabase } from "../lib/supabase";
import { AiAskRequest, AiAskResponse, AiChatMessage, AiStagePlanInput, StageDraft } from "../types/domain";
import { AI_SAFETY_DISCLAIMER, AiAssistantAdapter, AiServiceError } from "./aiAssistantService";

interface ServerError {
  error?: { code?: string; message?: string };
  message?: string;
}

async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AiServiceError("UNAUTHORIZED", "Your session has expired. Please sign in again.");
  return token;
}

// POST to an Edge Function and map its error codes to AiServiceError.
async function callFunction<T>(name: string, body: unknown, signal: AbortSignal): Promise<T> {
  const token = await accessToken();
  let res: Response;
  try {
    res = await fetch(`${functionsUrl}/${name}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: publicAnonKey,
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    if (signal.aborted) throw new AiServiceError("TIMEOUT", "Request timed out or was cancelled.");
    throw new AiServiceError("SERVICE_ERROR", "Cannot reach the AI service. Check your connection and retry.");
  }

  const json = (await res.json().catch(() => ({}))) as T & ServerError;
  if (res.ok) return json;

  // TC-F04-08: users see a plain message without HTTP status codes, also when an
  // older Edge Function version still puts "(HTTP 503)" in its message.
  const serverMessage = (json.error?.message ?? json.message ?? "").replace(/\s*\(HTTP \d{3}\)/g, "").trim();
  const message = serverMessage || "The AI service is not available right now. Please retry.";
  const code = json.error?.code;
  if (res.status === 401 || res.status === 403 || code === "UNAUTHORIZED" || code === "FORBIDDEN") {
    throw new AiServiceError("UNAUTHORIZED", message);
  }
  if (res.status === 400 || code === "VALIDATION") throw new AiServiceError("VALIDATION", message);
  if (res.status === 504 || code === "TIMEOUT") throw new AiServiceError("TIMEOUT", message);
  throw new AiServiceError("SERVICE_ERROR", message);
}

// Adapter for the chat screen. Only projectId and question are sent; the
// server ignores client context and history anyway.
export const liveAiAssistantAdapter: AiAssistantAdapter = {
  async ask(request: AiAskRequest, signal: AbortSignal): Promise<AiAskResponse> {
    const r = await callFunction<Partial<AiAskResponse>>(
      "ask-assistant",
      { projectId: request.projectId, question: request.question },
      signal,
    );
    if (typeof r.answer !== "string") {
      throw new AiServiceError("SERVICE_ERROR", "Unexpected response format from the AI service.");
    }
    return {
      answer: r.answer,
      disclaimer: r.disclaimer?.trim() || AI_SAFETY_DISCLAIMER,
      isRefusal: Boolean(r.isRefusal),
      missingRecords: Array.isArray(r.missingRecords) ? r.missingRecords : undefined,
    };
  },
};

export const AI_TIMEOUT_MS = 20_000; // NFR-02

// UC-06: asks the server for a stage plan draft. Nothing is saved until the
// owner confirms it (ADR-003). Stops waiting after 20 seconds.
export async function generateStagePlanLive(
  projectId: string,
  input: AiStagePlanInput,
  externalSignal?: AbortSignal,
): Promise<{ drafts: StageDraft[]; disclaimer: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onAbort, { once: true });
  try {
    const r = await callFunction<{ drafts?: StageDraft[]; disclaimer?: string }>(
      "generate-stage-plan",
      { projectId, ...input },
      controller.signal,
    );
    if (!Array.isArray(r.drafts) || r.drafts.length === 0) {
      throw new AiServiceError("SERVICE_ERROR", "The AI returned an empty stage plan. Please retry.");
    }
    return { drafts: r.drafts, disclaimer: r.disclaimer ?? "" };
  } catch (err) {
    if (controller.signal.aborted && !externalSignal?.aborted) {
      throw new AiServiceError("TIMEOUT", "The AI did not answer within 20 seconds. Retry or add stages manually.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}

// Saved chat (ai_chat_messages, owner only). The server stores each answer
// followed by its disclaimer; split it back out for display.
export async function loadChatHistory(projectId: string, limit = 40): Promise<AiChatMessage[]> {
  const { data, error } = await supabase
    .from("ai_chat_messages")
    .select("id, role, content, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    // Older rows saved a question and its answer with the same timestamp; in
    // this newest-first list the answer must come first, so after reversing
    // the question is shown before its answer. chat_role is an enum declared
    // ('user', 'assistant'), so descending puts 'assistant' first.
    .order("role", { ascending: false })
    .limit(limit);
  if (error) throw new AiServiceError("SERVICE_ERROR", "Could not load the chat history.");
  return [...(data ?? [])].reverse().map((m) => {
    let content: string = m.content;
    let disclaimer: string | undefined;
    if (m.role === "assistant") {
      const suffix = `\n\n${AI_SAFETY_DISCLAIMER}`;
      if (content.endsWith(suffix)) content = content.slice(0, -suffix.length);
      disclaimer = AI_SAFETY_DISCLAIMER;
    }
    return {
      id: m.id,
      projectId,
      role: m.role as AiChatMessage["role"],
      content,
      disclaimer,
      createdAt: m.created_at,
    };
  });
}

// "New chat": removes the saved history so the AI starts without earlier turns.
export async function clearChatHistory(projectId: string): Promise<void> {
  const { error } = await supabase.from("ai_chat_messages").delete().eq("project_id", projectId);
  if (error) throw new AiServiceError("SERVICE_ERROR", "Could not clear the chat history.");
}
