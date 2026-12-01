import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Building2 } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

interface SectionShellProps {
  title: string;
  description: string;
  stageLabel: string;
  plannedScope: string[];
  icon: LucideIcon;
}

export function SectionShell({
  title,
  description,
  stageLabel,
  plannedScope,
  icon: Icon,
}: SectionShellProps) {
  const { activeProject } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <Icon className="h-4 w-4" />
          <span>{stageLabel}</span>
        </div>
        <h1 className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{description}</p>
      </div>

      {!activeProject ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <Building2 className="mx-auto h-8 w-8 text-slate-400 dark:text-slate-500" />
          <h2 className="mt-3 font-display text-base font-semibold">
            Nenhuma obra ativa selecionada
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Cadastre ou selecione uma obra em Minhas Obras para acompanhar esta seção.
          </p>
          <div className="mt-5">
            <Link
              to="/app/obras"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              Ir para Minhas Obras
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Obra ativa:{" "}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {activeProject.name}
            </strong>{" "}
            ({activeProject.city}/{activeProject.stateUf})
          </p>

          <ul className="mt-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
            {plannedScope.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <p className="mt-5 rounded-lg bg-slate-50 p-3.5 text-xs text-slate-600 dark:bg-slate-800/70 dark:text-slate-400">
            Rota ativa e protegida pronta na navegação principal. As funcionalidades completas
            desta área serão ativadas na etapa correspondente do cronograma.
          </p>
        </section>
      )}
    </div>
  );
}
