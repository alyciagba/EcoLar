import type { VercelRequest, VercelResponse } from "@vercel/node";
import { verifySupabaseJwt } from "../_lib/supabaseAuth.ts";
import { handlePlanningProposalsRequest } from "../_lib/planningEngine.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ ok: false, error: "Método não permitido." });
    return;
  }

  const result = await handlePlanningProposalsRequest(
    req.headers.authorization,
    req.body,
    verifySupabaseJwt
  );

  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
}
