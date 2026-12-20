// Entry point deployed as the Edge Function "invite-crew".
import { InviteCrewHandler } from "./handler.ts";
import { authenticateInviter } from "./supabaseInviteStore.ts";

const handler = new InviteCrewHandler(authenticateInviter);

Deno.serve((req) => handler.handle(req));
