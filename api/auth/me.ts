import type { VercelRequest, VercelResponse } from "@vercel/node";
import { resolveAuthMe } from "../_lib/supabaseAuth.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ ok: false, error: "Método não permitido." });
    return;
  }

  const result = await resolveAuthMe(req.headers.authorization);
  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
}
