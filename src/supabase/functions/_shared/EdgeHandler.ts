// Template method shared by every Edge Function (PA3 class diagram):
// handle() = CORS -> authenticate() -> parse body -> execute() -> JSON response,
// and any failure goes through toErrorResponse().
import { corsHeaders, jsonResponse } from "./cors.ts";
import { AppError } from "./errors.ts";

export interface AuthContext {
  userId: string;
}

// Turns the request's Authorization header into the caller's identity and the
// data access objects bound to that caller (so RLS still applies).
export type Authenticator<Ctx extends AuthContext> = (req: Request) => Promise<Ctx>;

export abstract class EdgeHandler<Ctx extends AuthContext, Result> {
  constructor(private readonly authenticate: Authenticator<Ctx>) {}

  async handle(req: Request): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders });
    }
    try {
      if (req.method !== "POST") {
        throw new AppError("METHOD_NOT_ALLOWED", "Use POST.");
      }
      const ctx = await this.authenticate(req);
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        throw new AppError("VALIDATION", "The request body must be JSON.");
      }
      const result = await this.execute(ctx, body);
      return jsonResponse(200, result);
    } catch (err) {
      return this.toErrorResponse(err);
    }
  }

  protected abstract execute(ctx: Ctx, body: unknown): Promise<Result>;

  protected toErrorResponse(err: unknown): Response {
    if (err instanceof AppError) {
      return jsonResponse(err.status, { error: { code: err.code, message: err.message } });
    }
    // Unknown errors: log the detail on the server, return a generic message.
    console.error(err);
    return jsonResponse(500, {
      error: { code: "INTERNAL", message: "Something went wrong. Please try again." },
    });
  }
}
