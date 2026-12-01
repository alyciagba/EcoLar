import type {
  ArchitecturalPlanLevel,
  ProjectMainGoal,
  ProjectWorkType,
} from "../repositories/projectsRepository";

export interface PlanningStepFormShape {
  name: string;
  work_type: ProjectWorkType;
  address: string;
  city: string;
  state_uf: string;
  climate_region: string;
  terrain_type: string;
  area_m2: number;
  total_budget: number;
  start_date: string;
  expected_end_date: string | null;
  beneficiaries_count: number;
  architectural_plan_level: ArchitecturalPlanLevel;
  has_water: boolean;
  has_electricity: boolean;
  has_sanitation: boolean;
  main_goal: ProjectMainGoal;
  priorities: string[];
  defined_materials: string;
}

export function validatePlanningStep(
  step: 1 | 2 | 3 | 4,
  form: PlanningStepFormShape
): string | null {
  if (step === 1 || step === 4) {
    if (form.name.trim().length < 2) {
      return "Informe um nome para a obra (mínimo 2 caracteres).";
    }
    if (form.city.trim().length < 2) {
      return "Informe a cidade onde a obra será realizada.";
    }
    if (!/^[A-Z]{2}$/.test(form.state_uf.trim().toUpperCase())) {
      return "Selecione uma UF válida (2 letras).";
    }
    if (!form.terrain_type.trim()) {
      return "Selecione ou informe o tipo de terreno.";
    }
    if (!Number.isFinite(form.area_m2) || form.area_m2 <= 0) {
      return "Informe uma área estimada (m²) maior que zero.";
    }
  }

  if (step === 2 || step === 4) {
    if (!Number.isFinite(form.total_budget) || form.total_budget < 0) {
      return "Informe um orçamento total válido (zero ou positivo).";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.start_date)) {
      return "Informe uma data prevista de início válida.";
    }
    if (form.expected_end_date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(form.expected_end_date)) {
        return "Data prevista de término inválida.";
      }
      if (form.expected_end_date < form.start_date) {
        return "A data prevista de término não pode ser anterior à data de início.";
      }
    }
    if (!Number.isFinite(form.beneficiaries_count) || form.beneficiaries_count < 1) {
      return "Informe pelo menos 1 pessoa beneficiada pela obra.";
    }
  }

  if (step === 3 || step === 4) {
    if (!form.main_goal) {
      return "Selecione o objetivo principal da obra.";
    }
    if (!Array.isArray(form.priorities) || form.priorities.length === 0) {
      return "Selecione pelo menos uma prioridade para o planejamento.";
    }
  }

  return null;
}
