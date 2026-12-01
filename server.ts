import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  resolveAuthMe,
  verifySupabaseJwt,
  type AuthenticatedContext,
} from "./api/_lib/supabaseAuth.ts";
import { handlePlanningProposalsRequest } from "./api/_lib/planningEngine.ts";
import { handleWeatherRequest } from "./api/_lib/weatherEngine.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AuthenticatedExpressRequest extends express.Request {
  auth?: AuthenticatedContext;
}

export async function requireExpressAuth(
  req: AuthenticatedExpressRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const auth = await verifySupabaseJwt(req.headers.authorization);
  if (!auth.ok) {
    res.status(auth.status).json({
      ok: false,
      error: auth.error,
      code: auth.code,
    });
    return;
  }
  req.auth = auth;
  next();
}

const app = express();
app.use(express.json({ limit: "2mb" }));

// Public health check
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "ecolar-beta",
    timestamp: new Date().toISOString(),
  });
});

// Authenticated session & profile verification endpoint (shared with Vercel api/auth/me.ts)
app.get("/api/auth/me", async (req, res) => {
  const result = await resolveAuthMe(req.headers.authorization);
  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
});

// Hybrid planning proposals generator (shared with Vercel api/ai/planning-proposals.ts)
app.post("/api/ai/planning-proposals", async (req, res) => {
  const result = await handlePlanningProposalsRequest(
    req.headers.authorization,
    req.body,
    verifySupabaseJwt
  );
  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
});

// Real weather forecast via Open-Meteo (shared with Vercel api/weather.ts)
app.get("/api/weather", async (req, res) => {
  const projectId =
    typeof req.query.projectId === "string" ? req.query.projectId : undefined;
  const bypassCache =
    req.query.refresh === "1" || req.query.refresh === "true";
  const result = await handleWeatherRequest(
    req.headers.authorization,
    projectId,
    { bypassCache }
  );
  res.setHeader("Cache-Control", "no-store");
  res.status(result.status).json(result.body);
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get(/^\/(?!api\/).*/, (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build não encontrado.");
      }
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`EcoLar Beta servidor ativo na porta ${port}`);
  });
}

startServer();
