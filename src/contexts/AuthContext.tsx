import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import {
  ensureUserProfile,
  type ThemePreference,
  type UserProfile,
} from "../repositories/profileRepository";
import {
  listUserProjectsForRouting,
  type ProjectSummaryForRouting,
} from "../repositories/projectsRepository";

const THEME_STORAGE_KEY = "ecolar_theme_preference_v1";

function applyThemePreference(pref: string | null | undefined) {
  const normalized: ThemePreference =
    pref === "escuro" || pref === "automatico" ? pref : "claro";
  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalized);
  } catch {
    // ignore storage failures
  }
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark =
    normalized === "escuro" || (normalized === "automatico" && prefersDark);
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", isDark);
  }
}

export function mapAuthErrorMessage(error: { message: string }): string {
  const message = error.message.toLowerCase();

  if (
    message.includes("invalid login credentials") ||
    message.includes("invalid credentials")
  ) {
    return "E-mail ou senha incorretos. Confira os dados e tente novamente.";
  }
  if (
    message.includes("already registered") ||
    message.includes("user already registered")
  ) {
    return "Este e-mail já possui uma conta cadastrada. Tente fazer login.";
  }
  if (
    message.includes("password") &&
    (message.includes("length") ||
      message.includes("characters") ||
      message.includes("weak"))
  ) {
    return "A senha não atende aos requisitos mínimos de segurança.";
  }
  if (message.includes("invalid email") || message.includes("email address")) {
    return "Informe um endereço de e-mail válido.";
  }
  if (message.includes("rate limit") || message.includes("too many requests")) {
    return "Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.";
  }
  if (message.includes("fetch") || message.includes("network")) {
    return "Não foi possível conectar ao serviço de autenticação. Verifique sua conexão.";
  }

  return "Não foi possível concluir a autenticação. Tente novamente.";
}

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  projects: ProjectSummaryForRouting[];
  projectsCount: number;
  defaultAuthenticatedRoute: "/onboarding/planejamento" | "/app/inicio";
  isInitializing: boolean;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<"/onboarding/planejamento" | "/app/inicio">;
  signUp: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<"/onboarding/planejamento" | "/app/inicio">;
  signOut: () => Promise<void>;
  refreshAccountState: () => Promise<"/onboarding/planejamento" | "/app/inicio">;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [projects, setProjects] = useState<ProjectSummaryForRouting[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const requestVersionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const hydrateAccount = useCallback(
    async (
      nextSession: Session | null
    ): Promise<"/onboarding/planejamento" | "/app/inicio"> => {
      abortControllerRef.current?.abort();
      const version = ++requestVersionRef.current;

      if (!nextSession) {
        setSession(null);
        setProfile(null);
        setProjects([]);
        setAuthError(null);
        setIsInitializing(false);
        return "/onboarding/planejamento";
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setSession(nextSession);
      setAuthError(null);

      const fallbackName =
        (typeof nextSession.user.user_metadata?.full_name === "string" &&
          nextSession.user.user_metadata.full_name) ||
        (typeof nextSession.user.user_metadata?.name === "string" &&
          nextSession.user.user_metadata.name) ||
        "Usuário";

      try {
        const [loadedProfile, loadedProjects] = await Promise.all([
          ensureUserProfile(nextSession.user.id, fallbackName, controller.signal),
          listUserProjectsForRouting(nextSession.user.id, controller.signal),
        ]);

        if (controller.signal.aborted || requestVersionRef.current !== version) {
          return loadedProjects.length > 0 ? "/app/inicio" : "/onboarding/planejamento";
        }

        setProfile(loadedProfile);
        setProjects(loadedProjects);
        applyThemePreference(loadedProfile.theme_preference);
        setIsInitializing(false);

        return loadedProjects.length > 0 ? "/app/inicio" : "/onboarding/planejamento";
      } catch (err) {
        if (controller.signal.aborted || requestVersionRef.current !== version) {
          return "/onboarding/planejamento";
        }
        setAuthError(
          err instanceof Error
            ? "Não foi possível carregar os dados da sua conta. Tente atualizar a página."
            : "Erro inesperado ao carregar os dados da sua conta."
        );
        setIsInitializing(false);
        throw err;
      }
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    let initialResolved = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === "INITIAL_SESSION") {
        initialResolved = true;
        void hydrateAccount(nextSession).catch(() => {
          // error state already captured in hydrateAccount
        });
        return;
      }

      if (event === "SIGNED_OUT") {
        void hydrateAccount(null);
        return;
      }

      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED"
      ) {
        void hydrateAccount(nextSession).catch(() => {
          // error state already captured
        });
      }
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted || initialResolved) return;
        if (error) {
          setAuthError("Não foi possível restaurar sua sessão. Faça login novamente.");
          setIsInitializing(false);
          return;
        }
        void hydrateAccount(data.session).catch(() => {
          // error state already captured
        });
      })
      .catch(() => {
        if (!mounted || initialResolved) return;
        setAuthError("Não foi possível verificar sua sessão. Verifique sua conexão.");
        setIsInitializing(false);
      });

    return () => {
      mounted = false;
      abortControllerRef.current?.abort();
      subscription.unsubscribe();
    };
  }, [hydrateAccount]);

  const signIn = useCallback(
    async (
      email: string,
      password: string
    ): Promise<"/onboarding/planejamento" | "/app/inicio"> => {
      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.session) {
        throw new Error(
          error
            ? mapAuthErrorMessage(error)
            : "Não foi possível iniciar sua sessão. Tente novamente."
        );
      }

      return hydrateAccount(data.session);
    },
    [hydrateAccount]
  );

  const signUp = useCallback(
    async (
      fullName: string,
      email: string,
      password: string
    ): Promise<"/onboarding/planejamento" | "/app/inicio"> => {
      setAuthError(null);
      const cleanName = fullName.trim();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: cleanName,
            name: cleanName,
          },
        },
      });

      if (error) {
        throw new Error(mapAuthErrorMessage(error));
      }

      if (!data.session) {
        throw new Error(
          "Conta criada, mas a sessão não foi iniciada automaticamente. Verifique a configuração de confirmação de e-mail no Supabase."
        );
      }

      return hydrateAccount(data.session);
    },
    [hydrateAccount]
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(mapAuthErrorMessage(error));
    }
    await hydrateAccount(null);
  }, [hydrateAccount]);

  const refreshAccountState = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return hydrateAccount(data.session);
  }, [hydrateAccount]);

  const projectsCount = projects.length;
  const defaultAuthenticatedRoute: "/onboarding/planejamento" | "/app/inicio" =
    projectsCount > 0 ? "/app/inicio" : "/onboarding/planejamento";

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      projects,
      projectsCount,
      defaultAuthenticatedRoute,
      isInitializing,
      authError,
      signIn,
      signUp,
      signOut,
      refreshAccountState,
    }),
    [
      session,
      profile,
      projects,
      projectsCount,
      defaultAuthenticatedRoute,
      isInitializing,
      authError,
      signIn,
      signUp,
      signOut,
      refreshAccountState,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de um AuthProvider.");
  }
  return ctx;
}
