import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  CloudOff,
  CloudRain,
  Droplets,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Thermometer,
  Wind,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  listProjectAlerts,
  resolveProjectAlert,
  syncEvaluatedAlerts,
  type ProjectAlertRow,
} from "../repositories/alertsRepository";
import { listDiaryEntries } from "../repositories/diaryRepository";
import { listProjectExpenses } from "../repositories/expensesRepository";
import { getProjectById } from "../repositories/projectsRepository";
import { listProjectStageSummaries } from "../repositories/stagesRepository";
import { listProjectTasks } from "../repositories/tasksRepository";
import {
  ALERT_SEVERITY_LABELS,
  ALERT_SOURCE_LABELS,
  ALERT_TYPE_LABELS,
  evaluateProjectAlerts,
  type AlertSeverity,
  type AlertSource,
  type AlertType,
} from "../services/alertsEngine";
import {
  fetchProjectWeather,
  type WeatherApiResponse,
} from "../services/weatherService";

const SEVERITY_BADGE: Record<AlertSeverity, string> = {
  alta: "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300",
  media:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300",
  baixa:
    "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const WEATHER_REASON_LABELS: Record<string, string> = {
  location_not_found:
    "Não foi possível localizar as coordenadas da cidade/UF cadastrada na obra.",
  timeout: "O serviço Open-Meteo excedeu o tempo limite de resposta.",
  geocoding_error: "Falha temporária ao geocodificar a cidade da obra.",
  forecast_error: "Falha temporária ao consultar a previsão na Open-Meteo.",
  invalid_provider_response: "Resposta incompleta da Open-Meteo.",
};

function formatDateTimeBR(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDayShort(dateStr: string): string {
  try {
    const dt = new Date(`${dateStr}T12:00:00Z`);
    return new Intl.DateTimeFormat("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      timeZone: "UTC",
    }).format(dt);
  } catch {
    return dateStr;
  }
}

export function AlertsPage() {
  const { user, activeProject, refreshAccountState } = useAuth();

  const [weather, setWeather] = useState<WeatherApiResponse | null>(null);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<ProjectAlertRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<"abertos" | "resolvidos">("abertos");
  const [typeFilter, setTypeFilter] = useState<"todos" | AlertType>("todos");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const runVerification = useCallback(
    async (options: { forceWeatherRefresh?: boolean; silentNotice?: boolean } = {}) => {
      if (!user || !activeProject) {
        setWeather(null);
        setAlerts([]);
        setLoading(false);
        return;
      }

      if (options.forceWeatherRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      setWeatherError(null);

      try {
        // Busca clima real (com fallback resiliente que nunca trava as demais regras)
        const weatherPromise: Promise<WeatherApiResponse | null> = fetchProjectWeather(
          activeProject.id,
          { refresh: options.forceWeatherRefresh }
        ).catch((err) => {
          setWeatherError(
            err instanceof Error
              ? err.message
              : "Previsão meteorológica temporariamente indisponível."
          );
          return null;
        });

        const [projectRow, stages, tasks, diaryEntries, expenses, weatherResult] =
          await Promise.all([
            getProjectById(user.id, activeProject.id),
            listProjectStageSummaries(activeProject.id, user.id),
            listProjectTasks(activeProject.id, user.id),
            listDiaryEntries(activeProject.id, user.id),
            listProjectExpenses(activeProject.id, user.id),
            weatherPromise,
          ]);

        setWeather(weatherResult);

        if (!projectRow) {
          const fallbackList = await listProjectAlerts(activeProject.id, user.id);
          setAlerts(fallbackList);
          return;
        }

        const candidates = evaluateProjectAlerts({
          project: projectRow,
          overview: activeProject,
          stages,
          tasks,
          diaryEntries,
          expenses,
          weather: weatherResult,
        });

        const syncResult = await syncEvaluatedAlerts({
          userId: user.id,
          projectId: activeProject.id,
          candidates,
        });

        setAlerts(syncResult.alerts);

        if (syncResult.insertedCount > 0 || syncResult.updatedCount > 0) {
          await refreshAccountState();
        }

        if (!options.silentNotice && options.forceWeatherRefresh) {
          setNotice(
            `Verificação atualizada: ${syncResult.insertedCount} novo(s) alerta(s), ${syncResult.updatedCount} atualizado(s).`
          );
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar e avaliar os alertas da obra."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, activeProject?.id]
  );

  useEffect(() => {
    setNotice(null);
    void runVerification({ forceWeatherRefresh: false, silentNotice: true });
  }, [runVerification]);

  const handleResolve = async (alertId: string) => {
    if (!user || !activeProject) return;
    setResolvingId(alertId);
    setError(null);
    try {
      await resolveProjectAlert({
        userId: user.id,
        projectId: activeProject.id,
        alertId,
      });
      const updatedList = await listProjectAlerts(activeProject.id, user.id);
      setAlerts(updatedList);
      await refreshAccountState();
      setNotice("Alerta marcado como resolvido.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível marcar o alerta como resolvido."
      );
    } finally {
      setResolvingId(null);
    }
  };

  const openAlerts = useMemo(
    () => alerts.filter((a) => !a.is_resolved),
    [alerts]
  );
  const resolvedAlerts = useMemo(
    () => alerts.filter((a) => a.is_resolved),
    [alerts]
  );

  const visibleAlerts = useMemo(() => {
    const base = statusFilter === "abertos" ? openAlerts : resolvedAlerts;
    if (typeFilter === "todos") return base;
    return base.filter((a) => a.alert_type === typeFilter);
  }, [statusFilter, typeFilter, openAlerts, resolvedAlerts]);

  if (!activeProject || !user) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
        <Bell className="mx-auto h-9 w-9 text-emerald-700 dark:text-emerald-400" />
        <h1 className="mt-3 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Nenhuma obra ativa selecionada
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Selecione ou crie uma obra ativa para acompanhar a previsão meteorológica real e os
          alertas financeiros, operacionais, de prazo e de desperdício.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            to="/onboarding/planejamento"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 dark:bg-emerald-600"
          >
            <Plus className="h-4 w-4" />
            Iniciar planejamento guiado
          </Link>
          <Link
            to="/app/obras"
            className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
          >
            Ir para Minhas Obras
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            Alertas Inteligentes & Previsão Real (Open-Meteo)
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeProject.name}
          </h1>
        </div>

        <button
          type="button"
          disabled={loading || refreshing}
          onClick={() => void runVerification({ forceWeatherRefresh: true })}
          className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500"
        >
          {refreshing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Atualizar verificação
        </button>
      </header>

      {/* Card de Previsão Meteorológica Real (Open-Meteo) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <MapPin className="h-3.5 w-3.5" />
              {weather?.location.city ?? activeProject.city}/
              {weather?.location.state_uf ?? activeProject.stateUf}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Previsão meteorológica real para a obra
            </h2>
          </div>

          {weather?.fetched_at && (
            <div className="text-left text-[11px] text-slate-500 dark:text-slate-400 sm:text-right">
              <p>Fonte: Open-Meteo {weather.cached ? "(cache 30 min)" : "(consulta ao vivo)"}</p>
              <p className="font-mono">Atualizado em {formatDateTimeBR(weather.fetched_at)}</p>
            </div>
          )}
        </div>

        {loading && !weather ? (
          <div className="mt-4 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
            <span>Consultando previsão real na Open-Meteo...</span>
          </div>
        ) : !weather || !weather.available || !weather.current ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <p className="font-semibold">
                Previsão meteorológica temporariamente indisponível
              </p>
              <p className="mt-0.5 leading-relaxed">
                {weatherError ||
                  (weather?.reason && WEATHER_REASON_LABELS[weather.reason]) ||
                  "Não foi possível obter os dados meteorológicos agora. Os demais alertas da obra (financeiro, prazo, operacional, desperdício e problemas) continuam funcionando normalmente."}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Condição atual */}
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Thermometer className="h-3.5 w-3.5 text-emerald-600" />
                  Agora
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {Math.round(weather.current.temperature_c)}°C
                </p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {weather.current.condition_label}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                  Precipitação atual
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
                  {weather.current.precipitation_mm.toFixed(1)} mm
                </p>
                {weather.current.humidity_pct !== null && (
                  <p className="text-xs text-slate-500">
                    Umidade: {Math.round(weather.current.humidity_pct)}%
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Wind className="h-3.5 w-3.5 text-slate-600" />
                  Vento e rajadas
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
                  {Math.round(weather.current.wind_gusts_kmh)} km/h
                </p>
                <p className="text-xs text-slate-500">
                  Vento médio: {Math.round(weather.current.wind_speed_kmh)} km/h
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Droplets className="h-3.5 w-3.5 text-teal-600" />
                  Sensação térmica
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
                  {weather.current.apparent_temperature_c !== null
                    ? `${Math.round(weather.current.apparent_temperature_c)}°C`
                    : "—"}
                </p>
                <p className="text-[11px] text-slate-500">
                  Coordenadas salvas ({weather.location.latitude?.toFixed(2)},{" "}
                  {weather.location.longitude?.toFixed(2)})
                </p>
              </div>
            </div>

            {/* Próximos dias */}
            {weather.daily.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {weather.daily.map((day) => {
                  const rainRisk =
                    day.precipitation_mm >= 10 || day.precipitation_probability_pct >= 60;
                  const windRisk = day.wind_gusts_max_kmh >= 40;
                  return (
                    <div
                      key={day.date}
                      className={`rounded-xl border p-3 text-xs ${
                        rainRisk || windRisk
                          ? "border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/20"
                          : "border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-800/30"
                      }`}
                    >
                      <p className="font-semibold capitalize text-slate-900 dark:text-slate-100">
                        {formatDayShort(day.date)}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-600 dark:text-slate-400">
                        {day.condition_label}
                      </p>
                      <p className="mt-1.5 font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        {Math.round(day.temp_min_c)}° / {Math.round(day.temp_max_c)}°C
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-sky-800 dark:text-sky-300">
                        Chuva: {day.precipitation_mm.toFixed(1)} mm ({Math.round(day.precipitation_probability_pct)}%)
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        Rajadas: {Math.round(day.wind_gusts_max_kmh)} km/h
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </div>
      )}

      {/* Lista de Alertas Reais com filtros Abertos / Resolvidos */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter("abertos")}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === "abertos"
                  ? "border-emerald-600 bg-emerald-700 text-white dark:bg-emerald-600"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              Abertos ({openAlerts.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("resolvidos")}
              className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === "resolvidos"
                  ? "border-emerald-600 bg-emerald-700 text-white dark:bg-emerald-600"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              Resolvidos ({resolvedAlerts.length})
            </button>
          </div>

          <select
            aria-label="Filtrar alertas por tipo"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "todos" | AlertType)}
            className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <option value="todos">Todos os tipos</option>
            {(Object.entries(ALERT_TYPE_LABELS) as [AlertType, string][]).map(
              ([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              )
            )}
          </select>
        </div>

        {loading ? (
          <div className="flex min-h-40 items-center justify-center">
            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
              <span>Avaliando alertas reais da obra...</span>
            </div>
          </div>
        ) : visibleAlerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
            <p className="mt-2 font-semibold text-slate-800 dark:text-slate-200">
              {statusFilter === "abertos"
                ? "Nenhum alerta aberto encontrado"
                : "Nenhum alerta resolvido registrado"}
            </p>
            <p className="mx-auto mt-1 max-w-md">
              {statusFilter === "abertos"
                ? "Todas as regras verificadas (clima, orçamento, prazos, operação, desperdício e ocorrências) estão dentro do esperado no momento."
                : "Quando você marcar alertas como resolvidos, o histórico ficará disponível aqui."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleAlerts.map((alert) => {
              const sev = (alert.severity as AlertSeverity) || "media";
              const type = (alert.alert_type as AlertType) || "operacional";
              const source = (alert.source as AlertSource) || "system";
              const isBusy = resolvingId === alert.id;

              return (
                <article
                  key={alert.id}
                  className="rounded-2xl border border-slate-200 p-4 transition dark:border-slate-800 sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold ${SEVERITY_BADGE[sev]}`}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          Gravidade {ALERT_SEVERITY_LABELS[sev]}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {ALERT_TYPE_LABELS[type] ?? alert.alert_type}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {ALERT_SOURCE_LABELS[source] ?? alert.source}
                        </span>
                        <span className="font-mono text-slate-500">
                          · {formatDateTimeBR(alert.created_at)}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                        {alert.title}
                      </h3>

                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {alert.explanation}
                      </p>

                      <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                        <strong className="text-slate-900 dark:text-slate-100">
                          Ação recomendada:{" "}
                        </strong>
                        {alert.recommended_action}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center sm:flex-col sm:items-end">
                      {alert.is_resolved ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Resolvido
                          {alert.resolved_at ? ` · ${formatDateTimeBR(alert.resolved_at)}` : ""}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleResolve(alert.id)}
                          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Marcar como resolvido
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
