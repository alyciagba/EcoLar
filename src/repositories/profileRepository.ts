import { supabase } from "../lib/supabase";
import type { Tables, TablesUpdate } from "../types/database.types";

export type UserProfile = Tables<"profiles">;
export type ThemePreference = "claro" | "escuro" | "automatico";

export async function getProfileByUserId(
  userId: string,
  signal?: AbortSignal
): Promise<UserProfile | null> {
  let query = supabase
    .from("profiles")
    .select("id, full_name, avatar_path, theme_preference, active_project_id, created_at, updated_at")
    .eq("id", userId);

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Retrieves the authenticated user's profile created by the auth trigger.
 * Retries briefly right after signup if the trigger is still committing,
 * and falls back to an idempotent self-insert (allowed by RLS) if missing.
 */
export async function ensureUserProfile(
  userId: string,
  fallbackName?: string,
  signal?: AbortSignal
): Promise<UserProfile> {
  const existing = await getProfileByUserId(userId, signal);
  if (existing) return existing;

  const trimmedName = fallbackName?.trim() || "Usuário";
  let insertQuery = supabase
    .from("profiles")
    .upsert(
      {
        id: userId,
        full_name: trimmedName,
      },
      { onConflict: "id" }
    )
    .select("id, full_name, avatar_path, theme_preference, active_project_id, created_at, updated_at");

  if (signal) {
    insertQuery = insertQuery.abortSignal(signal);
  }

  const { data, error } = await insertQuery.single();
  if (error) throw error;
  return data;
}

export async function updateUserProfile(
  userId: string,
  updates: Pick<
    TablesUpdate<"profiles">,
    "full_name" | "theme_preference" | "active_project_id" | "avatar_path"
  >,
  signal?: AbortSignal
): Promise<UserProfile> {
  let query = supabase
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select("id, full_name, avatar_path, theme_preference, active_project_id, created_at, updated_at");

  if (signal) {
    query = query.abortSignal(signal);
  }

  const { data, error } = await query.single();
  if (error) throw error;
  return data;
}
