import { verifySupabaseJwt, type AuthResult } from "./supabaseAuth.ts";

export interface CurrentWeatherData {
  temperature_c: number;
  apparent_temperature_c: number | null;
  humidity_pct: number | null;
  precipitation_mm: number;
  wind_speed_kmh: number;
  wind_gusts_kmh: number;
  weather_code: number;
  condition_label: string;
}

export interface DailyForecastItem {
  date: string;
  weather_code: number;
  condition_label: string;
  temp_min_c: number;
  temp_max_c: number;
  precipitation_mm: number;
  precipitation_probability_pct: number;
  wind_gusts_max_kmh: number;
}

export interface WeatherLocationData {
  city: string;
  state_uf: string;
  latitude: number | null;
  longitude: number | null;
  geocoded_now: boolean;
}

export interface WeatherApiResponse {
  ok: true;
  available: boolean;
  reason: string | null;
  source: "open-meteo";
  cached: boolean;
  fetched_at: string;
  location: WeatherLocationData;
  current: CurrentWeatherData | null;
  daily: DailyForecastItem[];
}

export interface WeatherEngineOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  verifyJwt?: (header: string | string[] | undefined) => Promise<AuthResult>;
  bypassCache?: boolean;
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutos
const DEFAULT_TIMEOUT_MS = 5000; // 5 segundos
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const UF_TO_STATE_NAME: Record<string, string> = {
  AC: "Acre",
  AL: "Alagoas",
  AP: "Amapá",
  AM: "Amazonas",
  BA: "Bahia",
  CE: "Ceará",
  DF: "Distrito Federal",
  ES: "Espírito Santo",
  GO: "Goiás",
  MA: "Maranhão",
  MT: "Mato Grosso",
  MS: "Mato Grosso do Sul",
  MG: "Minas Gerais",
  PA: "Pará",
  PB: "Paraíba",
  PR: "Paraná",
  PE: "Pernambuco",
  PI: "Piauí",
  RJ: "Rio de Janeiro",
  RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul",
  RO: "Rondônia",
  RR: "Roraima",
  SC: "Santa Catarina",
  SP: "São Paulo",
  SE: "Sergipe",
  TO: "Tocantins",
};

interface CacheEntry {
  cacheKey: string;
  expiresAt: number;
  payload: WeatherApiResponse;
}

const weatherCache = new Map<string, CacheEntry>();

export function clearWeatherCache(): void {
  weatherCache.clear();
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function mapWmoWeatherCode(code: number): string {
  if (code === 0) return "Céu limpo";
  if (code === 1) return "Predominantemente limpo";
  if (code === 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Nevoeiro";
  if (code === 51 || code === 53 || code === 55) return "Garoa";
  if (code === 56 || code === 57) return "Garoa congelante";
  if (code === 61) return "Chuva fraca";
  if (code === 63) return "Chuva moderada";
  if (code === 65) return "Chuva forte";
  if (code === 66 || code === 67) return "Chuva congelante";
  if (code === 71 || code === 73 || code === 75 || code === 77) return "Neve ou granizo leve";
  if (code === 80) return "Pancadas leves de chuva";
  if (code === 81) return "Pancadas moderadas de chuva";
  if (code === 82) return "Pancadas fortes de chuva";
  if (code === 95) return "Tempestade com trovoadas";
  if (code === 96 || code === 99) return "Tempestade forte com granizo";
  return "Condição variável";
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface GeocodingApiResult {
  results?: Array<{
    name?: string;
    latitude?: number;
    longitude?: number;
    country_code?: string;
    admin1?: string;
  }>;
}

interface ForecastApiResult {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
    wind_gusts_10m_max?: number[];
  };
}

async function geocodeBrazilCity(
  city: string,
  stateUf: string,
  timeoutMs: number,
  fetchImpl: typeof fetch
): Promise<{ latitude: number; longitude: number } | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    city
  )}&count=10&language=pt&format=json&countryCode=BR`;

  const payload = await fetchJsonWithTimeout<GeocodingApiResult>(
    url,
    timeoutMs,
    fetchImpl
  );

  const candidates = (payload.results ?? []).filter(
    (item) =>
      typeof item.latitude === "number" &&
      typeof item.longitude === "number" &&
      (item.country_code ?? "BR").toUpperCase() === "BR"
  );

  if (candidates.length === 0) return null;

  const expectedState = UF_TO_STATE_NAME[stateUf.toUpperCase()];
  if (expectedState) {
    const normState = normalizeText(expectedState);
    const exactStateMatch = candidates.find(
      (c) => c.admin1 && normalizeText(c.admin1) === normState
    );
    if (exactStateMatch) {
      return {
        latitude: exactStateMatch.latitude!,
        longitude: exactStateMatch.longitude!,
      };
    }
  }

  return {
    latitude: candidates[0].latitude!,
    longitude: candidates[0].longitude!,
  };
}

function buildUnavailableResponse(params: {
  reason: string;
  city: string;
  stateUf: string;
  latitude: number | null;
  longitude: number | null;
}): WeatherApiResponse {
  return {
    ok: true,
    available: false,
    reason: params.reason,
    source: "open-meteo",
    cached: false,
    fetched_at: new Date().toISOString(),
    location: {
      city: params.city,
      state_uf: params.stateUf,
      latitude: params.latitude,
      longitude: params.longitude,
      geocoded_now: false,
    },
    current: null,
    daily: [],
  };
}

export async function handleWeatherRequest(
  authorizationHeader: string | string[] | undefined,
  rawProjectId: string | string[] | undefined,
  options: WeatherEngineOptions = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const verifyJwt = options.verifyJwt ?? verifySupabaseJwt;
  const auth = await verifyJwt(authorizationHeader);
  if (!auth.ok) {
    return {
      status: auth.status,
      body: {
        ok: false,
        error: auth.error,
        code: auth.code,
      },
    };
  }

  const projectId = (
    Array.isArray(rawProjectId) ? rawProjectId[0] : rawProjectId ?? ""
  ).trim();

  if (!UUID_REGEX.test(projectId)) {
    return {
      status: 400,
      body: {
        ok: false,
        error: "Informe um projectId válido para consultar a previsão meteorológica.",
        code: "INVALID_PROJECT_ID",
      },
    };
  }

  const { data: project, error: projectErr } = await auth.supabase
    .from("projects")
    .select("id, city, state_uf, latitude, longitude")
    .eq("id", projectId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (projectErr) {
    return {
      status: 500,
      body: {
        ok: false,
        error: "Não foi possível consultar a localização da obra.",
        code: "PROJECT_QUERY_ERROR",
      },
    };
  }

  if (!project) {
    return {
      status: 404,
      body: {
        ok: false,
        error: "Obra não encontrada ou sem permissão de acesso.",
        code: "PROJECT_NOT_FOUND",
      },
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const cacheIdentity = `${project.id}:${project.city}:${project.state_uf}:${project.latitude ?? "x"}:${project.longitude ?? "x"}`;

  if (!options.bypassCache) {
    const cached = weatherCache.get(project.id);
    if (
      cached &&
      cached.cacheKey === cacheIdentity &&
      cached.expiresAt > Date.now()
    ) {
      return {
        status: 200,
        body: {
          ...cached.payload,
          cached: true,
        } as unknown as Record<string, unknown>,
      };
    }
  }

  let lat = project.latitude !== null ? Number(project.latitude) : null;
  let lon = project.longitude !== null ? Number(project.longitude) : null;
  let geocodedNow = false;

  if (lat === null || lon === null) {
    try {
      const geo = await geocodeBrazilCity(
        project.city,
        project.state_uf,
        timeoutMs,
        fetchImpl
      );
      if (!geo) {
        return {
          status: 200,
          body: buildUnavailableResponse({
            reason: "location_not_found",
            city: project.city,
            stateUf: project.state_uf,
            latitude: null,
            longitude: null,
          }) as unknown as Record<string, unknown>,
        };
      }
      lat = Math.round(geo.latitude * 1000000) / 1000000;
      lon = Math.round(geo.longitude * 1000000) / 1000000;
      geocodedNow = true;

      // Persiste latitude e longitude na obra para evitar geocodificações repetidas
      await auth.supabase
        .from("projects")
        .update({ latitude: lat, longitude: lon })
        .eq("id", project.id)
        .eq("user_id", auth.user.id);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      return {
        status: 200,
        body: buildUnavailableResponse({
          reason: isAbort ? "timeout" : "geocoding_error",
          city: project.city,
          stateUf: project.state_uf,
          latitude: null,
          longitude: null,
        }) as unknown as Record<string, unknown>,
      };
    }
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max` +
    `&timezone=America%2FSao_Paulo&forecast_days=5`;

  try {
    const forecast = await fetchJsonWithTimeout<ForecastApiResult>(
      forecastUrl,
      timeoutMs,
      fetchImpl
    );

    if (!forecast.current || !forecast.daily || !Array.isArray(forecast.daily.time)) {
      return {
        status: 200,
        body: buildUnavailableResponse({
          reason: "invalid_provider_response",
          city: project.city,
          stateUf: project.state_uf,
          latitude: lat,
          longitude: lon,
        }) as unknown as Record<string, unknown>,
      };
    }

    const currentCode = Number(forecast.current.weather_code ?? 0);
    const current: CurrentWeatherData = {
      temperature_c: Number(forecast.current.temperature_2m ?? 0),
      apparent_temperature_c:
        forecast.current.apparent_temperature !== undefined
          ? Number(forecast.current.apparent_temperature)
          : null,
      humidity_pct:
        forecast.current.relative_humidity_2m !== undefined
          ? Number(forecast.current.relative_humidity_2m)
          : null,
      precipitation_mm: Number(forecast.current.precipitation ?? 0),
      wind_speed_kmh: Number(forecast.current.wind_speed_10m ?? 0),
      wind_gusts_kmh: Number(forecast.current.wind_gusts_10m ?? 0),
      weather_code: currentCode,
      condition_label: mapWmoWeatherCode(currentCode),
    };

    const daily: DailyForecastItem[] = forecast.daily.time.map((date, idx) => {
      const code = Number(forecast.daily?.weather_code?.[idx] ?? 0);
      return {
        date,
        weather_code: code,
        condition_label: mapWmoWeatherCode(code),
        temp_min_c: Number(forecast.daily?.temperature_2m_min?.[idx] ?? 0),
        temp_max_c: Number(forecast.daily?.temperature_2m_max?.[idx] ?? 0),
        precipitation_mm: Number(forecast.daily?.precipitation_sum?.[idx] ?? 0),
        precipitation_probability_pct: Number(
          forecast.daily?.precipitation_probability_max?.[idx] ?? 0
        ),
        wind_gusts_max_kmh: Number(forecast.daily?.wind_gusts_10m_max?.[idx] ?? 0),
      };
    });

    const responsePayload: WeatherApiResponse = {
      ok: true,
      available: true,
      reason: null,
      source: "open-meteo",
      cached: false,
      fetched_at: new Date().toISOString(),
      location: {
        city: project.city,
        state_uf: project.state_uf,
        latitude: lat,
        longitude: lon,
        geocoded_now: geocodedNow,
      },
      current,
      daily,
    };

    const updatedCacheIdentity = `${project.id}:${project.city}:${project.state_uf}:${lat}:${lon}`;
    weatherCache.set(project.id, {
      cacheKey: updatedCacheIdentity,
      expiresAt: Date.now() + CACHE_TTL_MS,
      payload: responsePayload,
    });

    return {
      status: 200,
      body: responsePayload as unknown as Record<string, unknown>,
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      status: 200,
      body: buildUnavailableResponse({
        reason: isAbort ? "timeout" : "forecast_error",
        city: project.city,
        stateUf: project.state_uf,
        latitude: lat,
        longitude: lon,
      }) as unknown as Record<string, unknown>,
    };
  }
}
