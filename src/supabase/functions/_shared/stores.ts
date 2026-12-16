// Data access used by the handlers. The real implementation
// (supabaseStores.ts) runs every query with the caller's JWT, so RLS and the
// RPC owner checks apply. Tests pass in-memory fakes instead.
import { AuthContext } from "./EdgeHandler.ts";

export interface AssistantStore {
  // RPC get_ai_project_context; throws AppError FORBIDDEN for non-owners.
  getProjectContext(projectId: string): Promise<unknown>;
  // Saves the sanitized question and the answer (with its disclaimer) to ai_chat_messages.
  saveExchange(projectId: string, userId: string, question: string, answer: string): Promise<void>;
}

export interface StagePlanStore {
  isProjectOwner(projectId: string, userId: string): Promise<boolean>;
}

export interface AssistantContext extends AuthContext {
  store: AssistantStore;
}

export interface StagePlanContext extends AuthContext {
  store: StagePlanStore;
}
