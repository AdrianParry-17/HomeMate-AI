// Real stores and authenticator, backed by supabase-js with the caller's JWT.
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by the Edge Runtime.
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "./errors.ts";
import { AssistantContext, AssistantStore, StagePlanContext, StagePlanStore } from "./stores.ts";

export async function clientForRequest(
  req: Request,
): Promise<{ db: SupabaseClient; userId: string; email: string }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) throw new AppError("UNAUTHORIZED", "Please sign in again.");

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) throw new AppError("INTERNAL", "Supabase environment is not configured.");

  const db = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new AppError("UNAUTHORIZED", "Please sign in again.");
  return { db, userId: data.user.id, email: data.user.email ?? "" };
}

function rpcError(message: string): AppError {
  if (message.includes("FORBIDDEN")) {
    return new AppError("FORBIDDEN", "Only the project owner can use the AI features of this project.");
  }
  return new AppError("INTERNAL", "Could not load the project data.");
}

class SupabaseAssistantStore implements AssistantStore {
  constructor(private readonly db: SupabaseClient) {}

  async getProjectContext(projectId: string): Promise<unknown> {
    const { data, error } = await this.db.rpc("get_ai_project_context", { p_project_id: projectId });
    if (error) throw rpcError(error.message);
    return data;
  }

  async saveExchange(projectId: string, userId: string, question: string, answer: string): Promise<void> {
    // One insert gives both rows the same now(), so the order of a question and
    // its answer was undefined (in the chat screen and in recent_chat sent to
    // the AI). The answer is stamped 1 ms after the question.
    const askedAt = new Date();
    const answeredAt = new Date(askedAt.getTime() + 1);
    const { error } = await this.db.from("ai_chat_messages").insert([
      {
        project_id: projectId,
        user_id: userId,
        role: "user",
        content: question,
        created_at: askedAt.toISOString(),
      },
      {
        project_id: projectId,
        user_id: userId,
        role: "assistant",
        content: answer,
        created_at: answeredAt.toISOString(),
      },
    ]);
    // The answer is still returned to the owner; only the history is affected.
    if (error) console.error(`Could not save chat history: ${error.message}`);
  }
}

class SupabaseStagePlanStore implements StagePlanStore {
  constructor(private readonly db: SupabaseClient) {}

  async isProjectOwner(projectId: string, userId: string): Promise<boolean> {
    const { data, error } = await this.db
      .from("projects")
      .select("owner_id")
      .eq("id", projectId)
      .maybeSingle();
    if (error) return false;
    return data?.owner_id === userId;
  }
}

export async function authenticateAssistant(req: Request): Promise<AssistantContext> {
  const { db, userId } = await clientForRequest(req);
  return { userId, store: new SupabaseAssistantStore(db) };
}

export async function authenticateStagePlan(req: Request): Promise<StagePlanContext> {
  const { db, userId } = await clientForRequest(req);
  return { userId, store: new SupabaseStagePlanStore(db) };
}
