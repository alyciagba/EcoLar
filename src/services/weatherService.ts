import { apiRequest } from "./apiClient";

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

export function fetchProjectWeather(
  projectId: string,
  options: { refresh?: boolean; signal?: AbortSignal } = {}
): Promise<WeatherApiResponse> {
  const qs = new URLSearchParams({ projectId });
  if (options.refresh) {
    qs.set("refresh", "1");
  }

  return apiRequest<WeatherApiResponse>(`/api/weather?${qs.toString()}`, {
    method: "GET",
    requireAuth: true,
    signal: options.signal,
  });
}
