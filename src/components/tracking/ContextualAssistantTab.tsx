import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Info,
  ListPlus,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import {
  ASSISTANT_FOCUS_LABELS,
  ASSISTANT_TECHNICAL_DISCLAIMER,
  type AssistantFocusKey,
  type ContextualGuidanceItem,
} from "../../services/contextualAssistant";
import {
  createProjectTask,
  type ProjectTaskRow,
} from "../../repositories/tasksRepository";
import { formatBRL } from "../../utils/formatters";

interface ContextualAssistantTabProps {
  userId: string;
  projectId: string;
  guidance: ContextualGuidanceItem[];
  existingTasks: ProjectTaskRow[];
  contextSummary: {
    currentStage: string;
    realProgressPct: number;
    pendingTasksCount: number;
    diaryCount: number;
    remainingBudget: number;
  };
  onRefresh: () => Promise<void>;
  onNotify: (message: string) => void;
}

const SEVERITY_STYLE: Record<
  ContextualGuidanceItem["severity"],
  { label: string; className: string }
> = {
  alta: {
    label: "Atenção prioritária",
    className:
      "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300",
  },
  media: {
    label: "Ação recomendada",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300",
  },
  informativa: {
    label: "Orientação prática",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
};

export function ContextualAssistantTab({
  userId,
  projectId,
  guidance,
  existingTasks,
  contextSummary,
  onRefresh,
  onNotify,
}: ContextualAssistantTabProps) {
  const [focusFilter, setFocusFilter] = useState<"todos" | AssistantFocusKey>("todos");
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const existingTaskTitles = useMemo(
    () => new Set(existingTasks.map((t) => t.title.trim().toLowerCase())),
    [existingTasks]
  );

  const availableFocuses = useMemo(() => {
    const present = new Set(guidance.map((g) => g.focus));
    return (Object.keys(ASSISTANT_FOCUS_LABELS) as AssistantFocusKey[]).filter((k) =>
      present.has(k)
    );
  }, [guidance]);

  const filteredGuidance =
    focusFilter === "todos"
      ? guidance
      : guidance.filter((g) => g.focus === focusFilter);

  const handleTurnIntoTask = async (item: ContextualGuidanceItem) => {
    setError(null);
    setCreatingId(item.id);
    try {
      const { created } = await createProjectTask({
        userId,
        projectId,
        skipIfDuplicateTitle: true,
        input: {
          title: item.suggestedTask.title,
          description: item.suggestedTask.description,
          category: item.suggestedTask.category,
          priority: item.suggestedTask.priority,
          stage_id: item.suggestedTask.stage_id,
          origin: "assistant",
        },
      });
      onNotify(
        created
          ? `Tarefa criada a partir do Assistente: "${item.suggestedTask.title}".`
          : "Esta orientação já estava registrada na lista de tarefas."
      );
      await onRefresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível transformar a orientação em tarefa."
      );
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Aviso obrigatório (não substitui profissional habilitado) */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <div>
          <p className="font-semibold">Assistente Contextual de Apoio (sem chat aberto)</p>
          <p className="mt-0.5 leading-relaxed">{ASSISTANT_TECHNICAL_DISCLAIMER}</p>
        </div>
      </div>

      {/* Resumo dos dados reais usados como contexto */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Etapa atual</p>
          <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
            {contextSummary.currentStage}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Progresso real</p>
          <p className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
            {Math.round(contextSummary.realProgressPct)}%
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Tarefas em aberto</p>
          <p className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
            {contextSummary.pendingTasksCount}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Registros no Diário</p>
          <p className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
            {contextSummary.diaryCount}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Saldo disponível</p>
          <p className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
            {formatBRL(contextSummary.remainingBudget)}
          </p>
        </div>
      </div>

      {/* Filtros por foco */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFocusFilter("todos")}
          className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
            focusFilter === "todos"
              ? "border-emerald-600 bg-emerald-700 text-white dark:bg-emerald-600"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          Todos os focos ({guidance.length})
        </button>
        {availableFocuses.map((focusKey) => (
          <button
            key={focusKey}
            type="button"
            onClick={() => setFocusFilter(focusKey)}
            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
              focusFilter === focusKey
                ? "border-emerald-600 bg-emerald-700 text-white dark:bg-emerald-600"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            }`}
          >
            {ASSISTANT_FOCUS_LABELS[focusKey]}
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </p>
      )}

      {/* Cards de orientação contextual */}
      {filteredGuidance.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <Compass className="mx-auto h-8 w-8 text-emerald-700 dark:text-emerald-400" />
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            Nenhuma orientação neste foco no momento.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredGuidance.map((item) => {
            const sev = SEVERITY_STYLE[item.severity];
            const alreadyTask = existingTaskTitles.has(
              item.suggestedTask.title.trim().toLowerCase()
            );
            const isBusy = creatingId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sev.className}`}
                    >
                      {item.severity === "alta" ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <Info className="h-3 w-3" />
                      )}
                      {sev.label}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {ASSISTANT_FOCUS_LABELS[item.focus]}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>

                  <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      Baseado nos dados reais da obra:
                    </p>
                    <p className="mt-0.5 leading-relaxed">{item.contextBasis}</p>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-slate-100">
                      Ação sugerida:{" "}
                    </strong>
                    {item.recommendation}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
                  {alreadyTask ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Já adicionada às tarefas
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleTurnIntoTask(item)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-950"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ListPlus className="h-3.5 w-3.5" />
                      )}
                      Transformar em tarefa
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
