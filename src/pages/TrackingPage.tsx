import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Layers,
  Leaf,
  Loader2,
  Plus,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getProjectById, type ProjectRow } from "../repositories/projectsRepository";
import {
  listDiaryEntries,
  type DiaryEntryRow,
} from "../repositories/diaryRepository";
import {
  listProjectStageSummaries,
  type StageSummaryItem,
} from "../repositories/stagesRepository";
import {
  listProjectTasks,
  type ProjectTaskRow,
} from "../repositories/tasksRepository";
import {
  listActiveImprovementCatalog,
  listProjectImprovements,
  type ImprovementCatalogRow,
  type ProjectImprovementRow,
} from "../repositories/improvementsRepository";
import { createDiaryPhotoSignedUrls } from "../services/diaryPhotos";
import { buildContextualGuidance } from "../services/contextualAssistant";
import { buildContextualRecommendations } from "../services/contextualRecommendations";
import { DiaryTab } from "../components/tracking/DiaryTab";
import { StagesAndTasksTab } from "../components/tracking/StagesAndTasksTab";
import { ContextualAssistantTab } from "../components/tracking/ContextualAssistantTab";
import { ContextualRecommendationsTab } from "../components/tracking/ContextualRecommendationsTab";

type TrackingSubTab = "diario" | "etapas" | "assistente" | "recomendacoes";

export function TrackingPage() {
  const { user, activeProject, refreshAccountState } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get("tab");
  const editEntryIdParam = searchParams.get("editEntryId");

  const [activeTab, setActiveTab] = useState<TrackingSubTab>(() =>
    tabParam === "etapas" ||
    tabParam === "assistente" ||
    tabParam === "recomendacoes"
      ? tabParam
      : "diario"
  );

  useEffect(() => {
    if (
      tabParam === "diario" ||
      tabParam === "etapas" ||
      tabParam === "assistente" ||
      tabParam === "recomendacoes"
    ) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleConsumeEditEntryParam = useCallback(() => {
    if (!searchParams.has("editEntryId")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("editEntryId");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);
  const [projectRow, setProjectRow] = useState<ProjectRow | null>(null);
  const [stages, setStages] = useState<StageSummaryItem[]>([]);
  const [tasks, setTasks] = useState<ProjectTaskRow[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryRow[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [catalog, setCatalog] = useState<ImprovementCatalogRow[]>([]);
  const [savedImprovements, setSavedImprovements] = useState<ProjectImprovementRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!user || !activeProject) {
      setProjectRow(null);
      setStages([]);
      setTasks([]);
      setDiaryEntries([]);
      setSignedUrls({});
      setSavedImprovements([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [proj, stageRows, taskRows, diaryRows, catalogRows, improvementRows] =
        await Promise.all([
          getProjectById(user.id, activeProject.id),
          listProjectStageSummaries(activeProject.id, user.id),
          listProjectTasks(activeProject.id, user.id),
          listDiaryEntries(activeProject.id, user.id),
          listActiveImprovementCatalog(),
          listProjectImprovements(activeProject.id, user.id),
        ]);

      setProjectRow(proj);
      setStages(stageRows);
      setTasks(taskRows);
      setDiaryEntries(diaryRows);
      setCatalog(catalogRows);
      setSavedImprovements(improvementRows);

      const photoPaths = diaryRows
        .map((e) => e.photo_path)
        .filter((p): p is string => Boolean(p));

      if (photoPaths.length > 0) {
        const urls = await createDiaryPhotoSignedUrls(photoPaths, 3600);
        setSignedUrls(urls);
      } else {
        setSignedUrls({});
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível carregar os dados de acompanhamento da obra."
      );
    } finally {
      setLoading(false);
    }
  }, [user, activeProject?.id]);

  useEffect(() => {
    setNotice(null);
    void loadAll();
  }, [loadAll]);

  const handleRefreshAll = useCallback(async () => {
    await Promise.all([loadAll(), refreshAccountState()]);
  }, [loadAll, refreshAccountState]);

  const guidanceItems = useMemo(() => {
    if (!projectRow || !activeProject) return [];
    return buildContextualGuidance({
      project: projectRow,
      overview: activeProject,
      stages,
      tasks,
      diaryEntries,
    });
  }, [projectRow, activeProject, stages, tasks, diaryEntries]);

  const recommendationItems = useMemo(() => {
    if (!projectRow) return [];
    return buildContextualRecommendations({
      project: projectRow,
      stages,
      diaryEntries,
      catalog,
      savedImprovements,
    });
  }, [projectRow, stages, diaryEntries, catalog, savedImprovements]);

  if (!activeProject || !user) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
        <BookOpen className="mx-auto h-9 w-9 text-emerald-700 dark:text-emerald-400" />
        <h1 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Nenhuma obra ativa selecionada
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Crie ou selecione uma obra ativa para registrar o Diário, acompanhar o progresso real
          das etapas e receber orientações contextuais.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            to="/onboarding/planejamento"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600"
          >
            <Plus className="h-4 w-4" />
            Iniciar planejamento guiado
          </Link>
          <Link
            to="/app/obras"
            className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
          >
            Ir para Minhas Obras
          </Link>
        </div>
      </div>
    );
  }

  const tabs: Array<{
    id: TrackingSubTab;
    label: string;
    shortLabel: string;
    icon: typeof BookOpen;
    count: number;
  }> = [
    {
      id: "diario",
      label: "Diário da Obra",
      shortLabel: "Diário",
      icon: BookOpen,
      count: diaryEntries.length,
    },
    {
      id: "etapas",
      label: "Etapas & Progresso",
      shortLabel: "Etapas",
      icon: Layers,
      count: stages.length,
    },
    {
      id: "assistente",
      label: "Assistente Contextual",
      shortLabel: "Assistente",
      icon: Compass,
      count: guidanceItems.length,
    },
    {
      id: "recomendacoes",
      label: "Recomendações Contextuais",
      shortLabel: "Recomendações",
      icon: Leaf,
      count: recommendationItems.filter((r) => r.status !== "descartada").length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cabeçalho da seção */}
      <header className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Acompanhamento da Obra
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeProject.name}
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Etapa atual: <strong>{activeProject.currentStage}</strong> · Progresso real:{" "}
            <strong className="font-mono">{Math.round(activeProject.realProgressPct)}%</strong> ·
            Tarefas em aberto:{" "}
            <strong className="font-mono">{activeProject.pendingTasksCount}</strong>
          </p>
        </div>

        {/* Navegação entre as 4 sub-abas */}
        <nav
          aria-label="Sub-abas de acompanhamento da obra"
          className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-4"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setNotice(null);
                  setActiveTab(tab.id);
                }}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-700 text-white shadow-sm dark:bg-emerald-600"
                    : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="hidden truncate sm:inline">{tab.label}</span>
                  <span className="truncate sm:hidden">{tab.shortLabel}</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Banner de feedback de sucesso */}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Estados de carregamento e erro */}
      {loading ? (
        <div className="flex min-h-60 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-700 dark:text-emerald-400" />
            <span>Carregando dados da obra...</span>
          </div>
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-semibold">Erro ao carregar acompanhamento</p>
          <p className="mt-1 text-xs">{error}</p>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="mt-4 inline-flex min-h-9 cursor-pointer items-center rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          {activeTab === "diario" && (
            <DiaryTab
              userId={user.id}
              projectId={activeProject.id}
              stages={stages}
              entries={diaryEntries}
              signedUrls={signedUrls}
              initialEditEntryId={editEntryIdParam}
              onConsumedInitialEdit={handleConsumeEditEntryParam}
              onRefresh={handleRefreshAll}
              onNotify={setNotice}
            />
          )}

          {activeTab === "etapas" && (
            <StagesAndTasksTab
              userId={user.id}
              projectId={activeProject.id}
              realProgressPct={activeProject.realProgressPct}
              stages={stages}
              tasks={tasks}
              onRefresh={handleRefreshAll}
              onNotify={setNotice}
            />
          )}

          {activeTab === "assistente" && (
            <ContextualAssistantTab
              userId={user.id}
              projectId={activeProject.id}
              guidance={guidanceItems}
              existingTasks={tasks}
              contextSummary={{
                currentStage: activeProject.currentStage,
                realProgressPct: activeProject.realProgressPct,
                pendingTasksCount: activeProject.pendingTasksCount,
                diaryCount: diaryEntries.length,
                remainingBudget: activeProject.remainingBudget,
              }}
              onRefresh={handleRefreshAll}
              onNotify={setNotice}
            />
          )}

          {activeTab === "recomendacoes" && (
            <ContextualRecommendationsTab
              userId={user.id}
              projectId={activeProject.id}
              recommendations={recommendationItems}
              onRefresh={handleRefreshAll}
              onNotify={setNotice}
            />
          )}
        </>
      )}
    </div>
  );
}
