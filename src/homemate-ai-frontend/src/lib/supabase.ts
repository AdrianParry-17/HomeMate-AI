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
