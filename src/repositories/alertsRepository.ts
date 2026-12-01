import { supabase } from "../lib/supabase";
import type { Json, Tables, TablesInsert } from "../types/database.types";
import type { AlertCandidate } from "../services/alertsEngine";

export type ProjectAlertRow = Tables<"project_alerts">;

const SEVERITY_ORDER: Record<string, number> = { alta: 0, media: 1, baixa: 2 };

function sortAlerts(rows: ProjectAlertRow[]): ProjectAlertRow[] {
  return [...rows].sort((a, b) => {
    if (a.is_resolved !== b.is_resolved) {
      return a.is_resolved ? 1 : -1;
    }
    if (!a.is_resolved) {
      const sevDiff =
        (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
      if (sevDiff !== 0) return sevDiff;
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

export async function listProjectAlerts(
  projectId: string,
  userId: string
): Promise<ProjectAlertRow[]> {
  const { data, error } = await supabase
    .from("project_alerts")
    .select("*")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return sortAlerts(data ?? []);
}

/**
 * Sincroniza candidatos gerados pelo motor de regras com project_alerts respeitando dedup_key:
 * - Se já existe alerta RESOLVIDO com a mesma dedup_key -> não recria duplicata.
 * - Se já existe alerta ABERTO com a mesma dedup_key -> atualiza detalhes somente se mudaram.
 * - Caso contrário -> insere novo alerta.
 */
export async function syncEvaluatedAlerts(params: {
  userId: string;
  projectId: string;
  candidates: AlertCandidate[];
}): Promise<{
  insertedCount: number;
  updatedCount: number;
  skippedResolvedCount: number;
  alerts: ProjectAlertRow[];
}> {
  const { userId, projectId, candidates } = params;

  const existing = await listProjectAlerts(projectId, userId);

  const openByKey = new Map<string, ProjectAlertRow>();
  const resolvedKeys = new Set<string>();

  for (const row of existing) {
    if (!row.dedup_key) continue;
    if (row.is_resolved) {
      resolvedKeys.add(row.dedup_key);
    } else {
      openByKey.set(row.dedup_key, row);
    }
  }

  let insertedCount = 0;
  let updatedCount = 0;
  let skippedResolvedCount = 0;
  const toInsert: TablesInsert<"project_alerts">[] = [];
  const seenInBatch = new Set<string>();

  for (const cand of candidates) {
    if (seenInBatch.has(cand.dedup_key)) continue;
    seenInBatch.add(cand.dedup_key);

    if (resolvedKeys.has(cand.dedup_key)) {
      skippedResolvedCount += 1;
      continue;
    }

    const openRow = openByKey.get(cand.dedup_key);
    if (openRow) {
      const changed =
        openRow.title !== cand.title ||
        openRow.explanation !== cand.explanation ||
        openRow.severity !== cand.severity ||
        openRow.recommended_action !== cand.recommended_action;

      if (changed) {
        const { error: updErr } = await supabase
          .from("project_alerts")
          .update({
            title: cand.title,
            explanation: cand.explanation,
            severity: cand.severity,
            recommended_action: cand.recommended_action,
            expires_at: cand.expires_at,
            metadata: cand.metadata as unknown as NonNullable<Json>,
          })
          .eq("id", openRow.id)
          .eq("project_id", projectId)
          .eq("user_id", userId);

        if (updErr) throw updErr;
        updatedCount += 1;
      }
      continue;
    }

    toInsert.push({
      project_id: projectId,
      user_id: userId,
      alert_type: cand.alert_type,
      severity: cand.severity,
      source: cand.source,
      title: cand.title,
      explanation: cand.explanation,
      recommended_action: cand.recommended_action,
      dedup_key: cand.dedup_key,
      source_diary_id: cand.source_diary_id,
      source_task_id: cand.source_task_id,
      expires_at: cand.expires_at,
      metadata: cand.metadata as unknown as NonNullable<Json>,
      is_resolved: false,
    });
  }

  if (toInsert.length > 0) {
    const { error: insErr } = await supabase
      .from("project_alerts")
      .insert(toInsert);
    if (insErr) throw insErr;
    insertedCount = toInsert.length;
  }

  const alerts = await listProjectAlerts(projectId, userId);
  return { insertedCount, updatedCount, skippedResolvedCount, alerts };
}

export async function resolveProjectAlert(params: {
  userId: string;
  projectId: string;
  alertId: string;
}): Promise<ProjectAlertRow> {
  const { userId, projectId, alertId } = params;
  const { data, error } = await supabase
    .from("project_alerts")
    .update({
      is_resolved: true,
      resolved_at: new Date().toISOString(),
    })
    .eq("id", alertId)
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}
