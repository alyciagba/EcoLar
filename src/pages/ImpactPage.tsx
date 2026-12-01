import { BarChart3 } from "lucide-react";
import { SectionShell } from "../components/common/SectionShell";

export function ImpactPage() {
  return (
    <SectionShell
      title="Economia e Impacto"
      description="Separação transparente entre dados reais registrados e estimativas das melhorias adotadas, com premissas visíveis."
      stageLabel="Sustentabilidade Real · Previsto na Etapa 6"
      icon={BarChart3}
      plannedScope={[
        "Dados reais: total gasto, saldo, variação financeira por etapa, desperdício percebido e economia registrada.",
        "Estimativas: água, CO₂, resíduos e economia potencial exclusivamente de melhorias adotadas/implementadas.",
        "Estados vazios claros quando ainda não houver dados cadastrados.",
      ]}
    />
  );
}
