-- ============================================================================
-- Migration 007: Strict RLS Policies, Role Grants & Contextual Catalog Seed
-- ============================================================================

-- 1. Revoke all access from anon across public schema
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;

-- 2. Explicit grants for authenticated role
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.projects,
  public.project_plans,
  public.project_plan_proposals,
  public.project_stages,
  public.project_tasks,
  public.project_improvements,
  public.diary_entries,
  public.project_expenses,
  public.project_alerts
TO authenticated;
GRANT SELECT, INSERT ON public.project_change_logs TO authenticated;
GRANT SELECT ON public.improvement_catalog TO authenticated;
GRANT SELECT ON public.v_project_stage_summary, public.v_project_overview TO authenticated;
GRANT EXECUTE ON FUNCTION public.activate_plan_proposal(uuid, uuid) TO authenticated;

-- 3. Enable RLS on all 12 tables
-- Note: project_expenses deliberately does NOT use FORCE ROW LEVEL SECURITY
-- so private.sync_diary_entry_to_expense() (SECURITY DEFINER) can maintain origin='diary' rows.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_plan_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_improvements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_change_logs ENABLE ROW LEVEL SECURITY;

-- 4. Policies: public.profiles
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- 5. Policies: public.projects
CREATE POLICY projects_select_own ON public.projects
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY projects_insert_own ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY projects_update_own ON public.projects
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY projects_delete_own ON public.projects
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 6. Policies: public.project_plans
CREATE POLICY project_plans_select_own ON public.project_plans
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_plans_insert_own ON public.project_plans
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_plans_update_own ON public.project_plans
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_plans_delete_own ON public.project_plans
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 7. Policies: public.project_plan_proposals
CREATE POLICY project_plan_proposals_select_own ON public.project_plan_proposals
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_plan_proposals_insert_own ON public.project_plan_proposals
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_plan_proposals_update_own ON public.project_plan_proposals
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_plan_proposals_delete_own ON public.project_plan_proposals
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 8. Policies: public.project_stages
CREATE POLICY project_stages_select_own ON public.project_stages
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_stages_insert_own ON public.project_stages
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_stages_update_own ON public.project_stages
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_stages_delete_own ON public.project_stages
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 9. Policies: public.project_tasks
CREATE POLICY project_tasks_select_own ON public.project_tasks
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_tasks_insert_own ON public.project_tasks
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_tasks_update_own ON public.project_tasks
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_tasks_delete_own ON public.project_tasks
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 10. Policies: public.improvement_catalog (read-only shared catalog)
CREATE POLICY improvement_catalog_select_active ON public.improvement_catalog
  FOR SELECT TO authenticated
  USING (is_active = true);

-- 11. Policies: public.project_improvements
CREATE POLICY project_improvements_select_own ON public.project_improvements
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_improvements_insert_own ON public.project_improvements
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_improvements_update_own ON public.project_improvements
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_improvements_delete_own ON public.project_improvements
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 12. Policies: public.diary_entries
CREATE POLICY diary_entries_select_own ON public.diary_entries
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY diary_entries_insert_own ON public.diary_entries
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY diary_entries_update_own ON public.diary_entries
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY diary_entries_delete_own ON public.diary_entries
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 13. Policies: public.project_expenses
-- Users can SELECT all their expenses (both manual and diary),
-- but direct INSERT/UPDATE/DELETE is restricted strictly to origin = 'manual'.
CREATE POLICY project_expenses_select_own ON public.project_expenses
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_expenses_insert_manual_own ON public.project_expenses
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND origin = 'manual'
    AND diary_entry_id IS NULL
  );

CREATE POLICY project_expenses_update_manual_own ON public.project_expenses
  FOR UPDATE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND origin = 'manual'
  )
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND origin = 'manual'
    AND diary_entry_id IS NULL
  );

CREATE POLICY project_expenses_delete_manual_own ON public.project_expenses
  FOR DELETE TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    AND origin = 'manual'
  );

-- 14. Policies: public.project_alerts
CREATE POLICY project_alerts_select_own ON public.project_alerts
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_alerts_insert_own ON public.project_alerts
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_alerts_update_own ON public.project_alerts
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY project_alerts_delete_own ON public.project_alerts
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 15. Policies: public.project_change_logs (append-only: NO UPDATE, NO DELETE)
CREATE POLICY project_change_logs_select_own ON public.project_change_logs
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY project_change_logs_insert_own ON public.project_change_logs
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- 16. Initial Contextual Improvement Catalog Seed
INSERT INTO public.improvement_catalog (
  slug, title, category,
  applicable_work_types, applicable_stages, applicable_goals,
  default_estimated_cost, default_estimated_savings,
  co2_avoided_kg, water_saved_liters, waste_avoided_kg,
  difficulty, ideal_timing, explanation, assumptions_text, sort_order
)
VALUES
  (
    'captacao-agua-chuva-cisterna',
    'Captação de água da chuva com mini cisterna',
    'Agua',
    ARRAY['construcao', 'ampliacao', 'reforma'],
    ARRAY['Cobertura e Telhado', 'Instalações Hidráulicas e Elétricas'],
    ARRAY['reduzir_impacto', 'economizar'],
    1150, 2400, 340, 28000, 40,
    'Media',
    'Antes da instalação de calhas e descidas pluviais',
    'Direciona a água do telhado por calhas com filtro de folhas para reservatório fechado de 1.000 L para uso não potável.',
    'Estimativa para telhado residencial de 60 a 90 m² em região com chuvas sazonais; uso em limpeza, quintal e descargas ao longo de 24 meses.',
    1
  ),
  (
    'telhado-claro-pintura-termica',
    'Telhado claro ou pintura térmica reflexiva',
    'Conforto Termico',
    ARRAY['construcao', 'reforma', 'ampliacao'],
    ARRAY['Cobertura e Telhado', 'Acabamento e Pintura'],
    ARRAY['conforto_termico', 'economizar', 'reduzir_impacto'],
    680, 2150, 620, 0, 25,
    'Facil',
    'Na fase de cobertura ou manutenção do telhado',
    'Telhas claras ou tinta acrílica reflexiva reduzem a absorção de calor solar e diminuem a temperatura interna dos cômodos.',
    'Estimativa para cobertura de ~70 m² considerando redução de uso de ventiladores/climatização em clima quente durante 24 meses.',
    2
  ),
  (
    'ventilacao-cruzada-aberturas',
    'Planejamento de ventilação cruzada nos cômodos',
    'Conforto Termico',
    ARRAY['construcao', 'ampliacao'],
    ARRAY['Planejamento e Terreno', 'Alvenaria e Estrutura'],
    ARRAY['conforto_termico', 'reduzir_impacto'],
    250, 1600, 490, 0, 0,
    'Media',
    'Antes de fechar a alvenaria e definir posição das janelas',
    'Alinhar vãos de janelas ou aberturas altas em paredes opostas renova o ar naturalmente e reduz umidade e mofo.',
    'Custo marginal baixo quando previsto antes da alvenaria; economia estimada sobre consumo elétrico de ventilação mecânica em 24 meses.',
    3
  ),
  (
    'reaproveitamento-madeira-formas',
    'Reaproveitamento de madeira das fôrmas',
    'Materiais',
    ARRAY['construcao', 'ampliacao'],
    ARRAY['Fundação e Alicerce', 'Alvenaria e Estrutura'],
    ARRAY['economizar', 'evitar_desperdicio', 'reduzir_impacto'],
    0, 1450, 510, 0, 380,
    'Facil',
    'Imediatamente após desforma da fundação ou pilares',
    'Limpar, remover pregos e empilhar tábuas com desmoldante permite reutilizá-las em vergas, vigas e andaimes leves.',
    'Estimativa baseada na reutilização de 2 a 3 ciclos das fôrmas em obra residencial de 60 a 90 m², reduzindo compra de pinus novo.',
    4
  ),
  (
    'compra-planejada-por-etapa',
    'Compra planejada de insumos perecíveis por etapa',
    'Gestao',
    ARRAY['construcao', 'reforma', 'ampliacao', 'regularizacao'],
    ARRAY['Planejamento e Terreno', 'Fundação e Alicerce', 'Alvenaria e Estrutura', 'Reboco e Piso'],
    ARRAY['economizar', 'evitar_desperdicio', 'acelerar_obra'],
    0, 2800, 390, 1500, 290,
    'Facil',
    'Antes de cada pedido de cimento, cal e argamassa',
    'Programar compras para 7 a 10 dias de execução evita empedramento por umidade, fretes de emergência e sobras paradas.',
    'Estimativa de 4% a 6% de economia sobre compras de aglomerantes e fretes em orçamento residencial médio.',
    5
  ),
  (
    'dosagem-padronizada-argamassa',
    'Dosagem padronizada de argamassa com balde medidor',
    'Materiais',
    ARRAY['construcao', 'reforma', 'ampliacao'],
    ARRAY['Alvenaria e Estrutura', 'Reboco e Piso', 'Impermeabilização'],
    ARRAY['evitar_desperdicio', 'economizar'],
    60, 1180, 740, 3200, 210,
    'Facil',
    'Durante preparo diário na masseira ou betoneira',
    'Medir cimento, areia e água em recipiente padrão evita traços fracos e sobras endurecidas no fim do expediente.',
    'Baseado na redução de 10% a 15% nas perdas de argamassa em alvenaria e reboco de obras de pequeno porte.',
    6
  ),
  (
    'iluminacao-natural-telha-translucida',
    'Iluminação natural estratégica em áreas de serviço',
    'Conforto Termico',
    ARRAY['construcao', 'reforma', 'ampliacao'],
    ARRAY['Cobertura e Telhado'],
    ARRAY['conforto_termico', 'economizar', 'reduzir_impacto'],
    190, 920, 280, 0, 10,
    'Facil',
    'Na montagem da cobertura',
    'Inserir telhas translúcidas ou claraboia simples em corredores e lavanderias elimina iluminação artificial diurna.',
    'Estimativa considerando 2 pontos de luz natural reduzindo 4 a 6 horas/dia de lâmpadas acesas ao longo de 24 meses.',
    7
  ),
  (
    'fornecedores-materiais-locais',
    'Priorização de depósitos e olarias locais',
    'Gestao',
    ARRAY['construcao', 'reforma', 'ampliacao', 'regularizacao'],
    ARRAY['Planejamento e Terreno', 'Fundação e Alicerce', 'Alvenaria e Estrutura'],
    ARRAY['economizar', 'reduzir_impacto', 'acelerar_obra'],
    0, 1320, 430, 0, 95,
    'Facil',
    'Na fase de cotação de blocos, areia e brita',
    'Comprar de fornecedores da própria cidade reduz frete, quebras no transporte e facilita trocas rápidas.',
    'Estimativa baseada em redução de 3 a 5 fretes de longa distância e menor índice de quebra em carga cerâmica.',
    8
  ),
  (
    'reuso-esquadrias-existentes',
    'Reaproveitamento de portas e janelas existentes',
    'Materiais',
    ARRAY['reforma', 'ampliacao'],
    ARRAY['Alvenaria e Estrutura', 'Acabamento e Pintura'],
    ARRAY['economizar', 'evitar_desperdicio', 'reduzir_impacto'],
    320, 1950, 310, 900, 160,
    'Media',
    'Antes de definir os vãos de alvenaria da reforma',
    'Restaurar, lixar e pintar esquadrias de madeira maciça preservadas evita descarte e substitui compras novas caras.',
    'Estimativa baseada na recuperação de 3 a 4 folhas de porta ou esquadrias em bom estado estrutural.',
    9
  ),
  (
    'protecao-estoque-canteiro',
    'Proteção de areia, cimento e blocos no canteiro',
    'Materiais',
    ARRAY['construcao', 'reforma', 'ampliacao'],
    ARRAY['Planejamento e Terreno', 'Fundação e Alicerce', 'Alvenaria e Estrutura', 'Impermeabilização'],
    ARRAY['evitar_desperdicio', 'economizar'],
    120, 1080, 260, 1200, 310,
    'Facil',
    'Desde o primeiro recebimento de insumos no canteiro',
    'Cobrir areia com lona presa e armazenar sacos de cimento sobre estrados longe do chão evita perdas por chuva e umidade.',
    'Estimativa considerando redução de até 12% na perda de areia lavada e sacos de cimento durante períodos chuvosos.',
    10
  )
ON CONFLICT (slug) DO NOTHING;
