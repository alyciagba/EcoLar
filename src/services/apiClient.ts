import { supabase } from "../lib/supabase";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  requireAuth?: boolean;
}

async function getAccessToken(): Promise<string | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) return null;
  return data.session?.access_token ?? null;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { body, headers: customHeaders, requireAuth = true, ...rest } = options;

  const headers = new Headers(customHeaders);
  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (requireAuth) {
    const token = await getAccessToken();
    if (!token) {
      throw new ApiError(
        "Sua sessão não está ativa. Entre novamente para continuar.",
        401,
        "UNAUTHENTICATED"
      );
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      "Não foi possível conectar ao servidor. Verifique sua conexão com a internet.",
      0,
      "NETWORK_ERROR"
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    if (response.status === 401) {
      throw new ApiError(
        (payload && typeof payload.error === "string" && payload.error) ||
          "Sessão expirada ou inválida. Faça login novamente.",
        401,
        "UNAUTHORIZED"
      );
    }
    throw new ApiError(
      (payload && typeof payload.error === "string" && payload.error) ||
        `Erro ao comunicar com o servidor (HTTP ${response.status}).`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export interface AuthMeResponse {
  ok: true;
  user: {
    id: string;
    email: string | null;
  };
  profile: {
    id: string;
    full_name: string;
    theme_preference: string;
    active_project_id: string | null;
  } | null;
  projectsCount: number;
}

export function fetchAuthenticatedMe(signal?: AbortSignal): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>("/api/auth/me", {
    method: "GET",
    requireAuth: true,
    signal,
  });
}
