import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

// Public values only (Supabase Dashboard > Project Settings > API).
// Set them in .env (see .env.example) or in the hosting provider's settings.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Base URL of the Edge Functions (used by the AI services with fetch + AbortSignal).
export const functionsUrl = `${supabaseUrl ?? "http://localhost:54321"}/functions/v1`;
export const publicAnonKey = supabaseAnonKey ?? "missing-anon-key";

// Supabase email links (password reset, crew invitation) open the app with
// "#access_token=...&type=recovery|invite", or "#error=...&error_description=..."
// when the link is expired or already used. supabase-js reads and then clears
// the URL, so the link type and error are captured here, before the client exists.
function readAuthLinkParams(): { type: string | null; error: string | null } {
  if (Platform.OS !== "web" || typeof window === "undefined") return { type: null, error: null };
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const get = (key: string) => hash.get(key) ?? query.get(key);
  return { type: get("type"), error: get("error_description") ?? get("error") };
}

const authLink = readAuthLinkParams();
export const initialAuthLinkType = authLink.type;
export const initialAuthLinkError = authLink.error;

export const supabase = createClient(
  supabaseUrl ?? "http://localhost:54321",
  supabaseAnonKey ?? "missing-anon-key",
  {
    auth: {
      // The web build uses the browser's localStorage; native apps use AsyncStorage.
      storage: Platform.OS === "web" ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === "web",
    },
  }
);
