import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleWeatherRequest } from "./_lib/weatherEngine.ts";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ ok: false, error: "Método não permitido." });
    return;
  }

  const bypassCache =
    req.query.refresh === "1" || req.query.refresh === "true";

  const result = await handleWeatherRequest(
    req.headers.authorization,
    req.query.projectId,
    { bypassCache }
  );

  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
}
