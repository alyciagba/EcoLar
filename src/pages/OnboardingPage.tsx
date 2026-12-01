import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2, ClipboardList, Leaf, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { fetchAuthenticatedMe, type AuthMeResponse } from "../services/apiClient";

export function OnboardingPage() {
  const { user, profile, projectsCount, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [isSigningOut, setIsSigningOut] = useState(false);
  const [meState, setMeState] = useState<{
    loading: boolean;
    data: AuthMeResponse | null;
    error: string | null;
  }>({ loading: false, data: null, error: null });

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleVerifyApi = async () => {
    setMeState({ loading: true, data: null, error: null });
    try {
      const data = await fetchAuthenticatedMe();
      setMeState({ loading: false, data, error: null });
    } catch (err) {
      setMeState({
        loading: false,
        data: null,
        error: err instanceof Error ? err.message : "Erro ao verificar sessão na API.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white dark:bg-emerald-600">
              <Leaf className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-bold">EcoLar Beta</span>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={isSigningOut}
            className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isSigningOut ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
            Sair da conta
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <ClipboardList className="h-4 w-4" />
            <span>Rota protegida: {location.pathname}</span>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold">
            Bem-vindo(a), {profile?.full_name ?? "Usuário"}!
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Sua conta (<strong>{user?.email}</strong>) está autenticada e seu perfil foi criado
            automaticamente no EcoLar Beta. Como você ainda possui{" "}
            <strong className="font-mono">{projectsCount}</strong> obra(s) cadastrada(s), o
            sistema direcionou você para o ponto de entrada do planejamento inicial.
          </p>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              Escopo da Etapa 2 validado
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Este shell autenticado confirma o fluxo de rotas públicas/privadas, recuperação do
              perfil e redirecionamento de primeiro acesso. O questionário guiado de 4 etapas com
              geração das 3 propostas personalizadas será construído na Etapa 4.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleVerifyApi()}
              disabled={meState.loading}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {meState.loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              Validar sessão na API (/api/auth/me)
            </button>

            <Link
              to="/app/obras"
              className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Ir para Minhas Obras
            </Link>

            {projectsCount > 0 && (
              <Link
                to="/app/inicio"
                className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Ir para /app/inicio
              </Link>
            )}
          </div>

          {meState.data && (
            <div className="mt-4 flex items-start gap-2 rounded-lg bg-emerald-50 p-3.5 text-xs text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">JWT validado pelo backend com sucesso (HTTP 200).</p>
                <p className="mt-0.5 font-mono">
                  user={meState.data.user.id} | profile={meState.data.profile?.full_name ?? "—"} |
                  projectsCount={meState.data.projectsCount}
                </p>
              </div>
            </div>
          )}

          {meState.error && (
            <p className="mt-4 rounded-lg bg-red-50 p-3.5 text-xs text-red-800 dark:bg-red-950/40 dark:text-red-200" role="alert">
              {meState.error}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
