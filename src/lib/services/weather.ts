/**
 * Open-Meteo adapter: the UV forecast, and the ground elevation of your own location.
 * Free, non-commercial API, no key or account. Data: CC BY 4.0, attribution required
 * ("Weather data by Open-Meteo.com", linked) wherever it is shown.
 *
 * Privacy: Open-Meteo logs IP addresses and request URLs for 90 days and shares them with
 * no one (https://open-meteo.com/en/terms). To keep the exact location private, coordinates
 * are rounded to COORDINATE_STEP before they leave the device.
 */

import { skyFromWeatherCode, type SkyState } from '#lib/sky.js';
import { isValidTimeZone } from '#lib/time.js';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const ELEVATION_URL = 'https://api.open-meteo.com/v1/elevation';

/** 0.05° ≈ 5.5 km north–south: finer than the UV and cloud data, coarse enough to hide a home address. */
export const COORDINATE_STEP = 0.05;

export function roundCoordinate(value: number, step = COORDINATE_STEP): number {
	// toFixed(2) removes binary noise such as 40.400000000000006.
	return Number((Math.round(value / step) * step).toFixed(2));
}

export function forecastUrl(latitude: number, longitude: number, forecastDays = 7): URL {
	const url = new URL(FORECAST_URL);
	url.searchParams.set('latitude', String(roundCoordinate(latitude)));
	url.searchParams.set('longitude', String(roundCoordinate(longitude)));
	url.searchParams.set('hourly', 'uv_index,uv_index_clear_sky,weather_code,cloud_cover,is_day');
	url.searchParams.set('timezone', 'auto');
	url.searchParams.set('forecast_days', String(forecastDays));
	return url;
}

export interface HourlyUv {
	/** IANA time zone of the location, e.g. "Europe/Madrid". */
	timezone: string;
	/** Ground elevation of the grid cell, in metres; undefined when the answer had none usable. */
	elevation?: number;
	/** Local times, ISO 8601 without offset, one per hour. */
	time: string[];
	/** All-sky UV index (includes clouds). */
	uvIndex: number[];
	/** Clear-sky UV index. */
	uvIndexClearSky: number[];
	/** WMO weather interpretation code. */
	weatherCode: (number | null)[];
	/** Total cloud cover, %. */
	cloudCover: (number | null)[];
	/** 1 while the sun is up. */
	isDay: (number | null)[];
}

export async function fetchHourlyUv(
	latitude: number,
	longitude: number,
	signal?: AbortSignal
): Promise<HourlyUv> {
	const response = await fetch(forecastUrl(latitude, longitude), { signal });
	if (!response.ok) throw new Error(`Open-Meteo responded ${response.status}`);
	return parseForecast(await response.json());
}

const isNumberIn = (v: unknown, min: number, max: number): v is number =>
	typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** Local hour as Open-Meteo writes it: 2026-06-21T13:00. */
const LOCAL_HOUR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** UV index has topped out around 43 (Andes, 2003); anything far past that is junk. */
const MAX_UV_INDEX = 50;

/**
 * Checks Open-Meteo's answer instead of trusting it. Throws (shown as "forecast unavailable")
 * when the time zone or the hourly UV series are unusable; a single bad hourly value becomes
 * 0 UV or "unknown" for that hour, and bad optional series are dropped.
 */
export function parseForecast(raw: unknown): HourlyUv {
	if (typeof raw !== 'object' || raw === null) throw new Error('Forecast is not an object');
	const data = raw as Record<string, unknown>;
	if (typeof data.timezone !== 'string' || !isValidTimeZone(data.timezone)) {
		throw new Error('Forecast has no valid time zone');
	}
	const hourly = (
		typeof data.hourly === 'object' && data.hourly !== null ? data.hourly : {}
	) as Record<string, unknown>;

	const isHour = (t: unknown): t is string => typeof t === 'string' && LOCAL_HOUR.test(t);
	const time: unknown = hourly.time;
	if (!Array.isArray(time) || !time.every(isHour)) throw new Error('Forecast has no valid hours');
	const hours = time.length;

	/** The same length as `time`, or nothing: a shorter or longer series can't be matched to hours. */
	const series = (v: unknown): unknown[] | null =>
		Array.isArray(v) && v.length === hours ? v : null;

	const uvIndex = series(hourly.uv_index);
	const uvIndexClearSky = series(hourly.uv_index_clear_sky);
	if (!uvIndex || !uvIndexClearSky) throw new Error('Forecast has no valid UV series');
	const uv = (v: unknown) => (isNumberIn(v, 0, MAX_UV_INDEX) ? v : 0);

	const optional = (v: unknown, valid: (x: unknown) => x is number) =>
		series(v)?.map((x) => (valid(x) ? x : null)) ?? [];

	return {
		timezone: data.timezone,
		elevation: isNumberIn(data.elevation, -500, 9000) ? data.elevation : undefined,
		time,
		uvIndex: uvIndex.map(uv),
		uvIndexClearSky: uvIndexClearSky.map(uv),
		weatherCode: optional(
			hourly.weather_code,
			(x): x is number => isNumberIn(x, 0, 99) && Number.isInteger(x)
		),
		cloudCover: optional(hourly.cloud_cover, (x): x is number => isNumberIn(x, 0, 100)),
		isDay: optional(hourly.is_day, (x): x is number => x === 0 || x === 1)
	};
}

/** Cloud modification factor for the model: all-sky ÷ clear-sky UV (1 when clear-sky UV is ~0). */
export function cloudFactor(uvIndex: number, uvIndexClearSky: number): number {
	if (uvIndexClearSky < 0.05) return 1;
	return Math.min(1, Math.max(0, uvIndex / uvIndexClearSky));
}

/**
 * Cloud factor for a session starting at local `date` (YYYY-MM-DD) `time` (HH:MM),
 * from the forecast hour it falls in; null when that hour isn't in the forecast.
 */
export function cloudFactorAt(forecast: HourlyUv, date: string, time: string): number | null {
	const i = hourIndex(forecast, date, time);
	if (i === -1) return null;
	return cloudFactor(forecast.uvIndex[i] ?? 0, forecast.uvIndexClearSky[i] ?? 0);
}

/** Clear-sky UV index for the hour a session starts in; null when that hour isn't in the forecast. */
export function clearSkyUvAt(forecast: HourlyUv, date: string, time: string): number | null {
	const i = hourIndex(forecast, date, time);
	return i === -1 ? null : (forecast.uvIndexClearSky[i] ?? 0);
}

/** The forecast sky for the hour a session starts in; null when unknown. */
export function skyAt(forecast: HourlyUv, date: string, time: string): SkyState | null {
	const i = hourIndex(forecast, date, time);
	const code = forecast.weatherCode[i];
	if (i === -1 || code == null) return null;
	return {
		kind: skyFromWeatherCode(code, forecast.cloudCover[i]),
		night: forecast.isDay[i] === 0
	};
}

function hourIndex(forecast: HourlyUv, date: string, time: string): number {
	return forecast.time.indexOf(`${date}T${time.slice(0, 2)}:00`);
}

/** Open-Meteo's elevation model at the same rounded point the forecast is asked for. */
export function elevationUrl(latitude: number, longitude: number): URL {
	const url = new URL(ELEVATION_URL);
	url.searchParams.set('latitude', String(roundCoordinate(latitude)));
	url.searchParams.set('longitude', String(roundCoordinate(longitude)));
	return url;
}

/** Metres above sea level from `{"elevation":[657]}`; null when the answer has none usable. */
export function parseElevation(raw: unknown): number | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const { elevation } = raw as { elevation?: unknown };
	const value = Array.isArray(elevation) ? elevation[0] : undefined;
	return isNumberIn(value, -500, 9000) ? value : null;
}

/**
 * Ground height for your own location when the device gives none (most computers, and phones
 * placed by Wi-Fi). Over the sea the model answers 0, which is right for the UV too.
 */
export async function fetchElevation(
	latitude: number,
	longitude: number,
	signal?: AbortSignal
): Promise<number | null> {
	const response = await fetch(elevationUrl(latitude, longitude), { signal });
	if (!response.ok) throw new Error(`Open-Meteo elevation responded ${response.status}`);
	return parseElevation(await response.json());
}
