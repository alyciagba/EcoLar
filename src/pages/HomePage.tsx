import { Link } from "react-router-dom";
import { ArrowRight, Building2, FolderKanban, MapPin } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { formatBRL, WORK_TYPE_LABELS } from "../utils/formatters";

export function HomePage() {
  const { profile, activeProject, projectsCount } = useAuth();

  if (!activeProject) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">
            Olá, {profile?.full_name ?? "Usuário"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Cadastre sua primeira obra para acompanhar etapas, orçamento e progresso real.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <Building2 className="mx-auto h-9 w-9 text-slate-400 dark:text-slate-500" />
          <h2 className="mt-3 font-display text-base font-semibold">
            Nenhuma obra cadastrada ainda
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Comece cadastrando sua obra em Minhas Obras para liberar o acompanhamento.
          </p>
          <div className="mt-5">
            <Link
              to="/app/obras"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Ir para Minhas Obras
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <MapPin className="h-3.5 w-3.5" />
            <span>
              {activeProject.city}/{activeProject.stateUf} ·{" "}
              {WORK_TYPE_LABELS[activeProject.workType] ?? activeProject.workType} ·{" "}
              {activeProject.areaM2} m²
            </span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeProject.name}
          </h1>
        </div>

        <Link
          to="/app/obras"
          className="inline-flex min-h-10 items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:self-auto"
        >
          <FolderKanban className="h-3.5 w-3.5" />
          Gerenciar obras ({projectsCount})
        </Link>
      </div>

      {/* Resumo objetivo com dados reais da view v_project_overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Progresso geral real</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {activeProject.realProgressPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Etapa atual: {activeProject.currentStage}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Orçamento planejado</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {formatBRL(activeProject.totalBudget)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Definido no cadastro da obra
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total gasto real</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {formatBRL(activeProject.totalSpent)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Saldo: {formatBRL(activeProject.remainingBudget)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">Acompanhamento</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            {activeProject.pendingTasksCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Atividades pendentes · {activeProject.openAlertsCount} alerta(s) aberto(s)
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        Os indicadores acima são consultados diretamente da view <code className="font-mono text-xs">v_project_overview</code> do
        EcoLar-Beta, sem dados simulados. Os blocos completos de atividades, alertas prioritários e
        resumo de impacto serão consolidados nas Etapas 4 a 7.
      </section>
    </div>
  );
}
