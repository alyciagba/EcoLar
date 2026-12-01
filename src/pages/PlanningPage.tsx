import { ClipboardList } from "lucide-react";
import { SectionShell } from "../components/common/SectionShell";

export function PlanningPage() {
  return (
    <SectionShell
      title="Planejamento"
      description="Fluxo guiado em quatro etapas, geração híbrida de três propostas personalizadas e replanejamento preservando histórico."
      stageLabel="Planejamento Guiado · Previsto na Etapa 4"
      icon={ClipboardList}
      plannedScope={[
        "Questionário guiado em 4 etapas adaptado às características da obra.",
        "Comparativo de 3 propostas personalizadas (Econômica, Equilibrada e Sustentável) com premissas explícitas.",
        "Ativação da proposta escolhida e replanejamento sem apagar diário, gastos ou progresso das etapas.",
      ]}
    />
  );
}
