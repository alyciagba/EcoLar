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
  updateUserProfile,
  type ThemePreference,
  type UserProfile,
} from "../repositories/profileRepository";
import {
  listUserProjectsForRouting,
  type ProjectSummaryForRouting,
} from "../repositories/projectsRepository";
import {
  createAvatarSignedUrl,
  deleteUserAvatar,
  uploadOrReplaceUserAvatar,
} from "../services/userAvatars";
import { deleteOwnAccountAndData } from "../services/accountDeletion";

const THEME_STORAGE_KEY = "ecolar_theme_preference_v1";

function readCachedTheme(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "escuro" || raw === "automatico" || raw === "claro") {
      return raw;
    }
  } catch {
    // ignore storage failures
  }
  return "claro";
}

function normalizeThemePreference(pref: string | null | undefined): ThemePreference {
  if (pref === "escuro" || pref === "automatico") return pref;
  return "claro";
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
  if (message.includes("same password") || message.includes("different from the old")) {
    return "A nova senha precisa ser diferente da senha atual.";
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
  avatarUrl: string | null;
  projects: ProjectSummaryForRouting[];
  projectsCount: number;
  activeProject: ProjectSummaryForRouting | null;
  themePreference: ThemePreference;
  resolvedTheme: "light" | "dark";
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
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  selectActiveProject: (projectId: string | null) => Promise<void>;
  updateProfileName: (fullName: string) => Promise<UserProfile>;
  uploadAvatar: (file: File) => Promise<void>;
  removeAvatar: () => Promise<void>;
  refreshAvatarUrl: () => Promise<string | null>;
  changePassword: (newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectSummaryForRouting[]>([]);
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(readCachedTheme);
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });
  const [isInitializing, setIsInitializing] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const requestVersionRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    setSystemDark(media.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  const resolvedTheme: "light" | "dark" =
    themePreference === "escuro" || (themePreference === "automatico" && systemDark)
      ? "dark"
      : "light";

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themePreference);
    } catch {
      // ignore storage failures
    }
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
    }
  }, [themePreference, resolvedTheme]);

  const hydrateAccount = useCallback(
    async (
      nextSession: Session | null
    ): Promise<"/onboarding/planejamento" | "/app/inicio"> => {
      abortControllerRef.current?.abort();
      const version = ++requestVersionRef.current;

      if (!nextSession) {
        setSession(null);
        setProfile(null);
        setAvatarUrl(null);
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
        setThemePreferenceState(normalizeThemePreference(loadedProfile.theme_preference));

        if (loadedProfile.avatar_path) {
          const signed = await createAvatarSignedUrl(loadedProfile.avatar_path, 3600);
          if (!controller.signal.aborted && requestVersionRef.current === version) {
            setAvatarUrl(signed);
          }
        } else {
          setAvatarUrl(null);
        }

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
        void hydrateAccount(nextSession).catch(() => {});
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
        void hydrateAccount(nextSession).catch(() => {});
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
        void hydrateAccount(data.session).catch(() => {});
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

  const setThemePreference = useCallback(
    async (pref: ThemePreference) => {
      setThemePreferenceState(pref);
      if (!session?.user.id) return;
      const updated = await updateUserProfile(session.user.id, {
        theme_preference: pref,
      });
      setProfile(updated);
    },
    [session?.user.id]
  );

  const selectActiveProject = useCallback(
    async (projectId: string | null) => {
      if (!session?.user.id) return;
      const updated = await updateUserProfile(session.user.id, {
        active_project_id: projectId,
      });
      setProfile(updated);
    },
    [session?.user.id]
  );

  const updateProfileName = useCallback(
    async (fullName: string): Promise<UserProfile> => {
      if (!session?.user.id) {
        throw new Error("Sessão não encontrada.");
      }
      const trimmed = fullName.trim();
      if (!trimmed) {
        throw new Error("Informe um nome válido.");
      }
      const updated = await updateUserProfile(session.user.id, {
        full_name: trimmed,
      });
      setProfile(updated);
      return updated;
    },
    [session?.user.id]
  );

  const uploadAvatar = useCallback(
    async (file: File) => {
      if (!session?.user.id) {
        throw new Error("Sessão não encontrada.");
      }
      const { avatarPath, signedUrl } = await uploadOrReplaceUserAvatar(
        session.user.id,
        file,
        profile?.avatar_path ?? null
      );
      setProfile((prev) => (prev ? { ...prev, avatar_path: avatarPath } : prev));
      setAvatarUrl(signedUrl);
    },
    [session?.user.id, profile?.avatar_path]
  );

  const removeAvatar = useCallback(async () => {
    if (!session?.user.id) {
      throw new Error("Sessão não encontrada.");
    }
    await deleteUserAvatar(session.user.id, profile?.avatar_path ?? null);
    setProfile((prev) => (prev ? { ...prev, avatar_path: null } : prev));
    setAvatarUrl(null);
  }, [session?.user.id, profile?.avatar_path]);

  const refreshAvatarUrl = useCallback(async (): Promise<string | null> => {
    if (!profile?.avatar_path) return null;
    const signed = await createAvatarSignedUrl(profile.avatar_path, 3600);
    setAvatarUrl(signed);
    return signed;
  }, [profile?.avatar_path]);

  const changePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw new Error(mapAuthErrorMessage(error));
    }
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!session?.user.id) {
      throw new Error("Sessão não encontrada. Faça login novamente.");
    }
    setAuthError(null);
    await deleteOwnAccountAndData(session.user.id, profile?.avatar_path ?? null);
    setThemePreferenceState("claro");
    await hydrateAccount(null);
  }, [session?.user.id, profile?.avatar_path, hydrateAccount]);

  const projectsCount = projects.length;
  const activeProject = useMemo(() => {
    if (projects.length === 0) return null;
    return (
      projects.find((p) => p.id === profile?.active_project_id) ?? projects[0]
    );
  }, [projects, profile?.active_project_id]);

  const defaultAuthenticatedRoute: "/onboarding/planejamento" | "/app/inicio" =
    projectsCount > 0 ? "/app/inicio" : "/onboarding/planejamento";

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      avatarUrl,
      projects,
      projectsCount,
      activeProject,
      themePreference,
      resolvedTheme,
      defaultAuthenticatedRoute,
      isInitializing,
      authError,
      signIn,
      signUp,
      signOut,
      refreshAccountState,
      setThemePreference,
      selectActiveProject,
      updateProfileName,
      uploadAvatar,
      removeAvatar,
      refreshAvatarUrl,
      changePassword,
      deleteAccount,
    }),
    [
      session,
      profile,
      avatarUrl,
      projects,
      projectsCount,
      activeProject,
      themePreference,
      resolvedTheme,
      defaultAuthenticatedRoute,
      isInitializing,
      authError,
      signIn,
      signUp,
      signOut,
      refreshAccountState,
      setThemePreference,
      selectActiveProject,
      updateProfileName,
      uploadAvatar,
      removeAvatar,
      refreshAvatarUrl,
      changePassword,
      deleteAccount,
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
