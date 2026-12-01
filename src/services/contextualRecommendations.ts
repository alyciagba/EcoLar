import type { DiaryEntryRow } from "../repositories/diaryRepository";
import type {
  ImprovementCatalogRow,
  ImprovementCategory,
  ImprovementStatus,
  ProjectImprovementRow,
} from "../repositories/improvementsRepository";
import type { ProjectRow } from "../repositories/projectsRepository";
import type { StageSummaryItem } from "../repositories/stagesRepository";
import { GOAL_LABELS, WORK_TYPE_LABELS } from "../utils/formatters";

export interface ContextualRecommendationItem {
  catalogId: string | null;
  projectImprovementId: string | null;
  slug: string;
  title: string;
  category: ImprovementCategory;
  difficulty: string;
  idealTiming: string;
  explanation: string;
  relevanceReason: string;
  assumptionsText: string;
  estimatedCost: number;
  estimatedSavings: number;
  co2AvoidedKg: number;
  waterSavedLiters: number;
  wasteAvoidedKg: number;
  status: ImprovementStatus;
  recordedSavings: number | null;
  adoptedAt: string | null;
  implementedAt: string | null;
  matchesCurrentStage: boolean;
}

/**
 * Cruza o catálogo real (improvement_catalog) com project_improvements e o contexto real da obra
 * (work_type, etapas não concluídas, main_goal, priorities, defined_materials, orçamento,
 * infraestrutura e sinais do Diário) SEM exibir ranking genérico.
 */
export function buildContextualRecommendations(params: {
  project: ProjectRow;
  stages: StageSummaryItem[];
  diaryEntries: DiaryEntryRow[];
  catalog: ImprovementCatalogRow[];
  savedImprovements: ProjectImprovementRow[];
}): ContextualRecommendationItem[] {
  const { project, stages, diaryEntries, catalog, savedImprovements } = params;

  const activeStage =
    stages.find((s) => s.status === "em_andamento") ??
    stages.find((s) => s.status === "nao_iniciada") ??
    null;

  const openStageNames = new Set(
    stages.filter((s) => s.status !== "concluida").map((s) => s.stageName)
  );
  if (project.current_stage) {
    openStageNames.add(project.current_stage);
  }

  const hasWasteSignal = diaryEntries.some(
    (e) => e.perceived_waste === "medio" || e.perceived_waste === "alto"
  );
  const hasRainSignal = diaryEntries.some((e) => e.weather_observed === "chuvoso");
  const workTypeLabel = WORK_TYPE_LABELS[project.work_type] ?? project.work_type;
  const mainGoalLabel = GOAL_LABELS[project.main_goal] ?? project.main_goal;
  const definedMaterialsLower = (project.defined_materials ?? "").toLowerCase();

  // Escala proporcional transparente baseada na área (referência do catálogo: 70 m²), limitada entre 0.65x e 1.8x
  const areaFactor =
    project.area_m2 > 0
      ? Math.max(0.65, Math.min(1.8, Math.round((project.area_m2 / 70) * 100) / 100))
      : 1;

  const savedByCatalogId = new Map<string, ProjectImprovementRow>();
  const savedByTitle = new Map<string, ProjectImprovementRow>();
  for (const row of savedImprovements) {
    if (row.catalog_id) savedByCatalogId.set(row.catalog_id, row);
    savedByTitle.set(row.title.trim().toLowerCase(), row);
  }

  const results: ContextualRecommendationItem[] = [];
  const usedSavedIds = new Set<string>();

  for (const item of catalog) {
    const saved =
      savedByCatalogId.get(item.id) ??
      savedByTitle.get(item.title.trim().toLowerCase()) ??
      null;

    if (saved) usedSavedIds.add(saved.id);

    const matchesWorkType =
      item.applicable_work_types.length === 0 ||
      item.applicable_work_types.includes(project.work_type);

    // Só exibe itens aplicáveis ao tipo de obra atual (ou que o usuário já decidiu registrar)
    if (!matchesWorkType && !saved) continue;

    const matchingStages = item.applicable_stages.filter((st) =>
      openStageNames.has(st)
    );
    const matchesCurrentStage = Boolean(
      activeStage && item.applicable_stages.includes(activeStage.stageName)
    );
    const matchesGoal = item.applicable_goals.includes(project.main_goal);

    const reasons: string[] = [];
    reasons.push(`Aplicável à sua ${workTypeLabel.toLowerCase()} (${project.area_m2} m²).`);

    if (matchesCurrentStage && activeStage) {
      reasons.push(`Momento ideal na etapa atual (${activeStage.stageName}).`);
    } else if (matchingStages.length > 0) {
      reasons.push(`Prevista para etapa ainda em aberto (${matchingStages[0]}).`);
    }

    if (matchesGoal) {
      reasons.push(`Alinhada diretamente ao seu objetivo principal (${mainGoalLabel.toLowerCase()}).`);
    }

    if (item.category === "Agua" && (!project.has_water || project.priorities.includes("economia_agua"))) {
      reasons.push("Reforçada pela prioridade de economia de água ou restrição hídrica do local.");
    }

    if (
      (item.category === "Materiais" || item.category === "Gestao") &&
      hasWasteSignal
    ) {
      reasons.push("Ganho imediato diante do desperdício relatado recentemente no Diário da Obra.");
    }

    if (item.slug === "protecao-estoque-canteiro" && hasRainSignal) {
      reasons.push("Crítica pelos registros recentes de chuva observados no Diário.");
    }

    if (
      item.slug === "telhado-claro-pintura-termica" &&
      (definedMaterialsLower.includes("telha") || project.priorities.includes("conforto_termico"))
    ) {
      reasons.push("Conversa diretamente com sua definição de cobertura e busca por conforto térmico.");
    }

    const scaledCost =
      saved !== null
        ? Number(saved.estimated_cost)
        : Math.round(Number(item.default_estimated_cost) * areaFactor);
    const scaledSavings =
      saved !== null
        ? Number(saved.estimated_savings)
        : Math.round(Number(item.default_estimated_savings) * areaFactor);

    const assumptionsText =
      saved?.assumptions_text ||
      `${item.assumptions_text} Valores estimados ajustados proporcionalmente para ${project.area_m2} m² (fator ${areaFactor}x sobre referência de 70 m²); sujeitos a variação conforme fornecedores locais.`;

    results.push({
      catalogId: item.id,
      projectImprovementId: saved?.id ?? null,
      slug: item.slug,
      title: saved?.title ?? item.title,
      category: (saved?.category ?? item.category) as ImprovementCategory,
      difficulty: item.difficulty,
      idealTiming: item.ideal_timing,
      explanation: item.explanation,
      relevanceReason: saved?.relevance_reason || reasons.join(" "),
      assumptionsText,
      estimatedCost: scaledCost,
      estimatedSavings: scaledSavings,
      co2AvoidedKg:
        saved !== null
          ? Number(saved.co2_avoided_kg)
          : Math.round(Number(item.co2_avoided_kg) * areaFactor),
      waterSavedLiters:
        saved !== null
          ? Number(saved.water_saved_liters)
          : Math.round(Number(item.water_saved_liters) * areaFactor),
      wasteAvoidedKg:
        saved !== null
          ? Number(saved.waste_avoided_kg)
          : Math.round(Number(item.waste_avoided_kg) * areaFactor),
      status: (saved?.status as ImprovementStatus) ?? "sugerida",
      recordedSavings:
        saved?.recorded_savings !== null && saved?.recorded_savings !== undefined
          ? Number(saved.recorded_savings)
          : null,
      adoptedAt: saved?.adopted_at ?? null,
      implementedAt: saved?.implemented_at ?? null,
      matchesCurrentStage,
    });
  }

  // Inclui eventuais melhorias salvas na obra que não estejam no catálogo ativo
  for (const saved of savedImprovements) {
    if (usedSavedIds.has(saved.id)) continue;
    results.push({
      catalogId: saved.catalog_id,
      projectImprovementId: saved.id,
      slug: `custom-${saved.id}`,
      title: saved.title,
      category: saved.category as ImprovementCategory,
      difficulty: "Media",
      idealTiming: "Conforme cronograma da obra",
      explanation: saved.relevance_reason || "Melhoria registrada nesta obra.",
      relevanceReason: saved.relevance_reason || "Registrada manualmente para esta obra.",
      assumptionsText:
        saved.assumptions_text ||
        "Estimativa registrada especificamente para esta obra.",
      estimatedCost: Number(saved.estimated_cost),
      estimatedSavings: Number(saved.estimated_savings),
      co2AvoidedKg: Number(saved.co2_avoided_kg),
      waterSavedLiters: Number(saved.water_saved_liters),
      wasteAvoidedKg: Number(saved.waste_avoided_kg),
      status: saved.status as ImprovementStatus,
      recordedSavings:
        saved.recorded_savings !== null ? Number(saved.recorded_savings) : null,
      adoptedAt: saved.adopted_at,
      implementedAt: saved.implemented_at,
      matchesCurrentStage: false,
    });
  }

  // Organização contextual (etapa atual primeiro, depois em andamento/adotadas, sem ranking numérico)
  return results.sort((a, b) => {
    if (a.status === "descartada" && b.status !== "descartada") return 1;
    if (b.status === "descartada" && a.status !== "descartada") return -1;
    if (a.matchesCurrentStage && !b.matchesCurrentStage) return -1;
    if (b.matchesCurrentStage && !a.matchesCurrentStage) return 1;
    return a.title.localeCompare(b.title, "pt-BR");
  });
}
