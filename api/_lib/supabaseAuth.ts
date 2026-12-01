import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/types/database.types";

export interface AuthenticatedContext {
  ok: true;
  user: {
    id: string;
    email: string | null;
  };
  token: string;
  supabase: SupabaseClient<Database>;
}

export interface AuthFailure {
  ok: false;
  status: 401 | 500;
  error: string;
  code: string;
}

export type AuthResult = AuthenticatedContext | AuthFailure;

function getSupabaseServerConfig(): { url: string; anonKey: string } | null {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

export function extractBearerToken(
  authorizationHeader: string | string[] | undefined
): string | null {
  const raw = Array.isArray(authorizationHeader)
    ? authorizationHeader[0]
    : authorizationHeader;

  if (!raw || typeof raw !== "string") return null;

  const match = raw.trim().match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

/**
 * Validates a Supabase JWT strictly through supabase.auth.getUser(token).
 * Uses only the public/publishable key and never trusts user_metadata for authorization.
 * Returns a request-scoped Supabase client carrying the verified user's JWT so RLS applies.
 */
export async function verifySupabaseJwt(
  authorizationHeader: string | string[] | undefined
): Promise<AuthResult> {
  const config = getSupabaseServerConfig();
  if (!config) {
    return {
      ok: false,
      status: 500,
      error: "Configuração do Supabase ausente no servidor.",
      code: "SERVER_CONFIG_MISSING",
    };
  }

  const token = extractBearerToken(authorizationHeader);
  if (!token) {
    return {
      ok: false,
      status: 401,
      error: "Token de autenticação ausente. Envie Authorization: Bearer <token>.",
      code: "MISSING_TOKEN",
    };
  }

  const supabase = createClient<Database>(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return {
      ok: false,
      status: 401,
      error: "Sessão inválida ou expirada.",
      code: "INVALID_TOKEN",
    };
  }

  return {
    ok: true,
    user: {
      id: data.user.id,
      email: data.user.email ?? null,
    },
    token,
    supabase,
  };
}

export async function resolveAuthMe(
  authorizationHeader: string | string[] | undefined
): Promise<{ status: number; body: Record<string, unknown> }> {
  const auth = await verifySupabaseJwt(authorizationHeader);
  if (!auth.ok) {
    return {
      status: auth.status,
      body: {
        ok: false,
        error: auth.error,
        code: auth.code,
      },
    };
  }

  const [{ data: profile, error: profileError }, { count, error: countError }] =
    await Promise.all([
      auth.supabase
        .from("profiles")
        .select("id, full_name, theme_preference, active_project_id")
        .eq("id", auth.user.id)
        .maybeSingle(),
      auth.supabase
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("user_id", auth.user.id),
    ]);

  if (profileError || countError) {
    return {
      status: 500,
      body: {
        ok: false,
        error: "Não foi possível consultar os dados da conta autenticada.",
        code: "PROFILE_QUERY_ERROR",
      },
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      user: {
        id: auth.user.id,
        email: auth.user.email,
      },
      profile: profile ?? null,
      projectsCount: count ?? 0,
    },
  };
}
