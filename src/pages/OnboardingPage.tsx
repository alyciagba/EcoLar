import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FolderKanban, Leaf, Loader2, LogOut } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { GuidedPlanningWizard } from "../components/planning/GuidedPlanningWizard";

export function OnboardingPage() {
  const { profile, projectsCount, signOut } = useAuth();
  const navigate = useNavigate();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white dark:bg-emerald-600">
              <Leaf className="h-4 w-4" />
            </div>
            <div>
              <span className="font-display text-base font-bold">EcoLar Beta</span>
              <p className="hidden text-[11px] text-slate-500 dark:text-slate-400 sm:block">
                Planejamento inicial guiado
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {projectsCount > 0 && (
              <Link
                to="/app/inicio"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <FolderKanban className="h-3.5 w-3.5" />
                Voltar ao painel
              </Link>
            )}

            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={isSigningOut}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {isSigningOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Primeiro acesso · Planejamento Guiado
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">
            Olá, {profile?.full_name ?? "Usuário"}! Vamos planejar sua obra.
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Responda em 4 passos rápidos para receber três propostas personalizadas
            (Econômica, Equilibrada e Sustentável) com divisão de orçamento, etapas e atividades
            iniciais.
          </p>
        </div>

        <GuidedPlanningWizard
          mode="onboarding"
          onActivated={() => {
            navigate("/app/inicio", { replace: true });
          }}
        />
      </main>
    </div>
  );
}
