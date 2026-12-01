import { Wallet } from "lucide-react";
import { SectionShell } from "../components/common/SectionShell";

export function ExpensesPage() {
  return (
    <SectionShell
      title="Gastos e Materiais"
      description="Fonte única de verdade financeira com compras manuais, gastos consolidados do Diário e comparativo Previsto × Realizado."
      stageLabel="Controle Financeiro · Previsto na Etapa 6"
      icon={Wallet}
      plannedScope={[
        "Cadastro e edição de compras manuais com quantidade, unidade e fornecedor opcionais.",
        "Exibição dos gastos consolidados originados do Diário com atalho para edição na origem.",
        "Comparação Previsto × Realizado por etapa baseada na view v_project_stage_summary.",
      ]}
    />
  );
}
