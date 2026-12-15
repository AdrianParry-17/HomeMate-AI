import { Platform } from "react-native";

const STORAGE_KEY = "homemate_ai_frontend_state_q2_v1";

export function loadPersistedJson<T>(): T | null {
  if (
    Platform.OS !== "web" ||
    typeof window === "undefined" ||
    !window.localStorage
  ) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function savePersistedJson<T>(data: T): void {
  if (
    Platform.OS !== "web" ||
    typeof window === "undefined" ||
    !window.localStorage
  ) {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}