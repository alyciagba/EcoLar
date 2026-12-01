import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Loader2,
  MapPin,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  createProject,
  deleteProjectWithCleanup,
  getProjectById,
  listProjectChangeLogs,
  updateProject,
  updateProjectStatus,
  type ProjectChangeLogRow,
  type ProjectFormInput,
  type ProjectRow,
  type ProjectStatusValue,
  type ProjectSummaryForRouting,
} from "../repositories/projectsRepository";
import { ProjectFormModal } from "../components/forms/ProjectFormModal";
import { formatBRL, GOAL_LABELS, WORK_TYPE_LABELS } from "../utils/formatters";

type FilterTab = "todas" | "planejamento" | "em_andamento" | "pausada" | "concluida";

const STATUS_BADGE: Record<ProjectStatusValue, { label: string; className: string }> = {
  em_andamento: {
    label: "Em andamento",
    className: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  pausada: {
    label: "Pausada",
    className: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  concluida: {
    label: "Concluída",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
};

const CHANGE_TYPE_LABELS: Record<string, string> = {
  budget_updated: "Orçamento",
  schedule_updated: "Prazo",
  scope_updated: "Escopo / Cadastro",
  plan_selected: "Plano inicial",
  plan_updated: "Replanejamento",
  status_changed: "Situação",
};

const PLAN_LEVEL_LABELS: Record<string, string> = {
  sim_completo: "Projeto completo",
  basico: "Projeto básico / croqui",
  nao: "Sem projeto arquitetônico",
};

function formatDateTimeBR(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatChangePayload(values: unknown): string {
  if (!values || typeof values !== "object" || Array.isArray(values)) return "—";
  const entries = Object.entries(values as Record<string, unknown>);
  if (entries.length === 0) return "—";
  return entries
    .map(([key, val]) => {
      if (key === "total_budget" && typeof val === "number") {
        return `Orçamento: ${formatBRL(val)}`;
      }
      if (Array.isArray(val)) return `${key}: ${val.join(", ") || "nenhuma"}`;
      if (typeof val === "boolean") return `${key}: ${val ? "Sim" : "Não"}`;
      if (val === null || val === "") return `${key}: não informado`;
      return `${key}: ${String(val)}`;
    })
    .join(" · ");
}

export function MyProjectsPage() {
  const {
    user,
    profile,
    projects,
    activeProject,
    selectActiveProject,
    refreshAccountState,
  } = useAuth();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<FilterTab>("todas");
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [editingProject, setEditingProject] = useState<ProjectRow | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);

  const [detailsProject, setDetailsProject] = useState<ProjectRow | null>(null);
  const [detailsLogs, setDetailsLogs] = useState<ProjectChangeLogRow[]>([]);
  const [loadingDetailsId, setLoadingDetailsId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ProjectSummaryForRouting | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const counts = useMemo(
    () => ({
      todas: projects.length,
      planejamento: projects.filter(
        (p) => !p.hasActivePlan && p.status !== "concluida"
      ).length,
      em_andamento: projects.filter((p) => p.status === "em_andamento").length,
      pausada: projects.filter((p) => p.status === "pausada").length,
      concluida: projects.filter((p) => p.status === "concluida").length,
    }),
    [projects]
  );

  const filteredProjects = useMemo(() => {
    if (filter === "todas") return projects;
    if (filter === "planejamento") {
      return projects.filter((p) => !p.hasActivePlan && p.status !== "concluida");
    }
    return projects.filter((p) => p.status === filter);
  }, [projects, filter]);

  const handleOpenAndSelect = async (projectId: string) => {
    setFeedback(null);
    await selectActiveProject(projectId);
    navigate("/app/inicio");
  };

  const handleCreateSubmit = async (
    input: ProjectFormInput,
    goToPlanning = false
  ) => {
    if (!user?.id) return;
    setFeedback(null);
    const created = await createProject(user.id, input);
    await selectActiveProject(created.id);
    await refreshAccountState();
    setShowCreateModal(false);
    setFeedback({
      type: "success",
      text: `Obra "${created.name}" criada e definida como obra ativa.`,
    });
    if (goToPlanning) {
      navigate("/app/planejamento");
    }
  };

  const handleStartEdit = async (projectId: string) => {
    if (!user?.id) return;
    setFeedback(null);
    setLoadingEditId(projectId);
    try {
      const fullProject = await getProjectById(user.id, projectId);
      if (!fullProject) {
        setFeedback({ type: "error", text: "Obra não encontrada." });
        return;
      }
      setEditingProject(fullProject);
    } catch {
      setFeedback({
        type: "error",
        text: "Não foi possível carregar os dados da obra para edição.",
      });
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleEditSubmit = async (input: ProjectFormInput) => {
    if (!user?.id || !editingProject) return;
    const updated = await updateProject(user.id, editingProject.id, editingProject, input);
    await refreshAccountState();
    setEditingProject(null);
    setFeedback({
      type: "success",
      text: `Alterações em "${updated.name}" salvas preservando o histórico de execução.`,
    });
  };

  const handleOpenDetails = async (projectId: string) => {
    if (!user?.id) return;
    setFeedback(null);
    setLoadingDetailsId(projectId);
    try {
      const [fullProject, logs] = await Promise.all([
        getProjectById(user.id, projectId),
        listProjectChangeLogs(user.id, projectId),
      ]);
      if (!fullProject) {
        setFeedback({ type: "error", text: "Obra não encontrada." });
        return;
      }
      setDetailsProject(fullProject);
      setDetailsLogs(logs);
    } catch {
      setFeedback({
        type: "error",
        text: "Não foi possível carregar os detalhes e o histórico da obra.",
      });
    } finally {
      setLoadingDetailsId(null);
    }
  };

  const handleChangeStatus = async (
    projectId: string,
    nextStatus: ProjectStatusValue
  ) => {
    if (!user?.id) return;
    setFeedback(null);
    setStatusBusyId(projectId);
    try {
      await updateProjectStatus(user.id, projectId, nextStatus);
      await refreshAccountState();
      setFeedback({
        type: "success",
        text: `Situação da obra atualizada para "${STATUS_BADGE[nextStatus].label}".`,
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Não foi possível atualizar a situação da obra.",
      });
    } finally {
      setStatusBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user?.id || !deleteTarget) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const deletedName = deleteTarget.name;
      await deleteProjectWithCleanup(
        user.id,
        deleteTarget.id,
        profile?.active_project_id ?? null
      );
      await refreshAccountState();
      setDeleteTarget(null);
      setFeedback({
        type: "success",
        text: `Obra "${deletedName}" e seus arquivos associados foram excluídos.`,
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Não foi possível excluir a obra. Tente novamente.",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Minhas Obras
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Cadastre, consulte, edite informações completas e acompanhe o histórico de alterações de
            cada obra separadamente.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 self-start rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Nova obra
        </button>
      </div>

      {feedback && (
        <p
          className={`rounded-lg p-3.5 text-xs font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"
          }`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.text}
        </p>
      )}

      {/* Filtros por situação */}
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-slate-800">
        {(
          [
            { id: "todas", label: `Todas (${counts.todas})` },
            { id: "planejamento", label: `Planejamento (${counts.planejamento})` },
            { id: "em_andamento", label: `Em andamento (${counts.em_andamento})` },
            { id: "pausada", label: `Pausadas (${counts.pausada})` },
            { id: "concluida", label: `Concluídas (${counts.concluida})` },
          ] as Array<{ id: FilterTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-medium transition ${
              filter === tab.id
                ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Lista de obras ou estado vazio honesto */}
      {filteredProjects.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <Building2 className="mx-auto h-9 w-9 text-slate-400 dark:text-slate-500" />
          <h2 className="mt-3 font-display text-base font-semibold">
            {projects.length === 0
              ? "Nenhuma obra cadastrada ainda"
              : "Nenhuma obra encontrada neste filtro"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {projects.length === 0
              ? "Cadastre sua primeira obra para organizar o planejamento, controlar o orçamento real e acompanhar o avanço por etapas."
              : "Selecione outro filtro acima ou cadastre uma nova obra."}
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              Cadastrar obra
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredProjects.map((project) => {
            const isActive = activeProject?.id === project.id;
            const badge = STATUS_BADGE[project.status];
            const isBusy = statusBusyId === project.id;

            return (
              <article
                key={project.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 transition dark:bg-slate-900 ${
                  isActive
                    ? "border-emerald-600 ring-1 ring-emerald-600/20 dark:border-emerald-500"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {!project.hasActivePlan && project.status !== "concluida" && (
                          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                            Aguardando planejamento
                          </span>
                        )}
                        {isActive && (
                          <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-semibold text-white dark:bg-emerald-600">
                            Obra ativa
                          </span>
                        )}
                      </div>
                      <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                        {project.name}
                      </h2>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {project.city}/{project.stateUf}
                        </span>
                        <span>·</span>
                        <span>{WORK_TYPE_LABELS[project.workType] ?? project.workType}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{project.areaM2} m²</span>
                      </p>
                    </div>
                  </div>

                  {/* Resumo financeiro e progresso real */}
                  <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/60">
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Orçamento</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatBRL(project.totalBudget)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Gasto real</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatBRL(project.totalSpent)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 dark:text-slate-400">Progresso real</p>
                      <p className="mt-0.5 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {project.realProgressPct}%
                      </p>
                    </div>
                  </div>
                </div>

                {/* Ações */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleOpenDetails(project.id)}
                      disabled={loadingDetailsId === project.id}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {loadingDetailsId === project.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                      Detalhes e histórico
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleStartEdit(project.id)}
                      disabled={loadingEditId === project.id}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {loadingEditId === project.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Pencil className="h-3.5 w-3.5" />
                      )}
                      Editar
                    </button>

                    {project.status === "em_andamento" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleChangeStatus(project.id, "pausada")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition hover:bg-amber-50 dark:border-slate-700 dark:text-amber-300 dark:hover:bg-amber-950/40"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Pausar
                      </button>
                    )}

                    {project.status === "pausada" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleChangeStatus(project.id, "em_andamento")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-emerald-800 transition hover:bg-emerald-50 dark:border-slate-700 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Retomar
                      </button>
                    )}

                    {project.status !== "concluida" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleChangeStatus(project.id, "concluida")}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Concluir
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
                      aria-label={`Excluir ${project.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleOpenAndSelect(project.id)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    {isActive ? "Abrir painel" : "Ativar obra"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Criar Obra */}
      {showCreateModal && (
        <ProjectFormModal
          mode="create"
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateSubmit}
        />
      )}

      {/* Modal Editar Obra */}
      {editingProject && (
        <ProjectFormModal
          mode="edit"
          initialProject={editingProject}
          onClose={() => setEditingProject(null)}
          onSubmit={handleEditSubmit}
        />
      )}

      {/* Modal Detalhes Completos + Histórico Somente Leitura */}
      {detailsProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 dark:bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes e histórico da obra"
        >
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="font-display text-lg font-bold">{detailsProject.name}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {detailsProject.city}/{detailsProject.state_uf} ·{" "}
                  {WORK_TYPE_LABELS[detailsProject.work_type] ?? detailsProject.work_type}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailsProject(null)}
                className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                aria-label="Fechar detalhes"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Orçamento planejado</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                    {formatBRL(Number(detailsProject.total_budget))}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Área</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                    {detailsProject.area_m2} m²
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Objetivo principal</dt>
                  <dd className="mt-0.5 font-medium">
                    {GOAL_LABELS[detailsProject.main_goal] ?? detailsProject.main_goal}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Projeto arquitetônico</dt>
                  <dd className="mt-0.5 font-medium">
                    {PLAN_LEVEL_LABELS[detailsProject.architectural_plan_level] ??
                      detailsProject.architectural_plan_level}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Início / Previsão</dt>
                  <dd className="mt-0.5 font-mono text-xs tabular-nums">
                    {detailsProject.start_date} → {detailsProject.expected_end_date ?? "Não definida"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Beneficiários</dt>
                  <dd className="mt-0.5 font-mono font-semibold tabular-nums">
                    {detailsProject.beneficiaries_count}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Infraestrutura</dt>
                  <dd className="mt-0.5 text-xs">
                    Água: {detailsProject.has_water ? "Sim" : "Não"} · Energia:{" "}
                    {detailsProject.has_electricity ? "Sim" : "Não"} · Saneamento:{" "}
                    {detailsProject.has_sanitation ? "Sim" : "Não"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Terreno / Clima</dt>
                  <dd className="mt-0.5 text-xs">
                    {detailsProject.terrain_type || "Não informado"} ·{" "}
                    {detailsProject.climate_region || "Não informado"}
                  </dd>
                </div>
                {detailsProject.address && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Endereço</dt>
                    <dd className="mt-0.5 text-xs">{detailsProject.address}</dd>
                  </div>
                )}
                {detailsProject.defined_materials && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Materiais definidos</dt>
                    <dd className="mt-0.5 text-xs">{detailsProject.defined_materials}</dd>
                  </div>
                )}
              </dl>

              {/* Histórico somente leitura */}
              <section className="border-t border-slate-200 pt-5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  <h3 className="text-sm font-semibold">
                    Histórico de alterações (somente leitura)
                  </h3>
                </div>

                {detailsLogs.length === 0 ? (
                  <p className="mt-3 rounded-lg bg-slate-50 p-4 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                    Nenhuma alteração importante registrada para esta obra até o momento.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {detailsLogs.map((log) => (
                      <li
                        key={log.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                            {CHANGE_TYPE_LABELS[log.change_type] ?? log.change_type} — {log.summary}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3" />
                            {formatDateTimeBR(log.created_at)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-slate-600 dark:text-slate-400">
                          <strong className="font-medium">Antes:</strong>{" "}
                          {formatChangePayload(log.previous_values)}
                        </p>
                        <p className="mt-0.5 text-slate-800 dark:text-slate-200">
                          <strong className="font-medium">Depois:</strong>{" "}
                          {formatChangePayload(log.new_values)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação explícita de exclusão */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 dark:bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão de obra"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-lg font-bold text-red-700 dark:text-red-400">
              Excluir obra permanentemente?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Você está prestes a excluir <strong>{deleteTarget.name}</strong>. Esta ação remove
              definitivamente etapas, planejamentos, registros do diário, fotografias no Storage,
              gastos, alertas e histórico de alterações desta obra.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="cursor-pointer rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-800 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirmar exclusão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
