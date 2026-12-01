import { Bell } from "lucide-react";
import { SectionShell } from "../components/common/SectionShell";

export function AlertsPage() {
  return (
    <SectionShell
      title="Alertas"
      description="Alertas operacionais, financeiros, de execução e meteorológicos baseados em dados reais da obra e da Open-Meteo."
      stageLabel="Alertas e Clima Real · Previsto na Etapa 7"
      icon={Bell}
      plannedScope={[
        "Previsão meteorológica real pela localização da obra via Open-Meteo com data e hora da última atualização.",
        "Alertas deduplicados por evento climático, limiar financeiro ou ocorrência registrada no Diário.",
        "Filtros entre alertas abertos e resolvidos sem alertas simulados.",
      ]}
    />
  );
}
