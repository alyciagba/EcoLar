import { Hammer } from "lucide-react";
import { SectionShell } from "../components/common/SectionShell";

export function TrackingPage() {
  return (
    <SectionShell
      title="Acompanhamento da Obra"
      description="Diário da Obra com fotos privadas, atualização manual de etapas e progresso ponderado, assistente e recomendações contextuais."
      stageLabel="Execução Cotidiana · Previsto na Etapa 5"
      icon={Hammer}
      plannedScope={[
        "Diário da Obra com registro de atividades, valor consolidado sincronizado e fotografias privadas (bucket diary-photos).",
        "Etapas e progresso ponderado atualizado manualmente pelo usuário (sem incremento automático pelo Diário).",
        "Assistente contextual e recomendações sustentáveis filtradas para a obra ativa.",
      ]}
    />
  );
}
