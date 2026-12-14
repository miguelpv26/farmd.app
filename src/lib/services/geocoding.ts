/**
 * Place search with Open-Meteo's geocoding API (GeoNames data, CC BY 4.0): only the text typed
 * into the search box is sent. And the name of the place you are in, for "use my location",
 * from OpenStreetMap's Nominatim (ODbL), which gets your position rounded to about 1 km.
 */

import { isValidTimeZone } from '#lib/time.js';

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

export interface Place {
	/** Display name; null for your own location until its name is known (or if it never is). */
	name: string | null;
	/** Region and country, for telling places with the same name apart. */
	detail?: string;
	latitude: number;
	longitude: number;
	/** IANA time zone. */
	timezone: string;
	/** True for the device's own position ("use my location"). */
	fromDevice?: boolean;
	/** Metres above sea level, when known. */
	elevation?: number;
}

type Point = Pick<Place, 'latitude' | 'longitude'>;

/** Great-circle distance between two points, in km (haversine, on a sphere of radius 6371 km). */
export function distanceKm(a: Point, b: Point): number {
	const rad = Math.PI / 180;
	const dLat = (b.latitude - a.latitude) * rad;
	const dLon = (b.longitude - a.longitude) * rad;
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function searchUrl(query: string, language: string, count = 6): URL {
	const url = new URL(GEOCODING_URL);
	url.searchParams.set('name', query.trim());
	url.searchParams.set('count', String(count));
	url.searchParams.set('language', language);
	url.searchParams.set('format', 'json');
	return url;
}

const isNumberIn = (v: unknown, min: number, max: number): v is number =>
	typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

const text = (v: unknown): string | undefined =>
	typeof v === 'string' && v.trim() ? v.trim() : undefined;

/**
 * One search result, checked instead of trusted: null when it has no name, coordinates
 * out of range or a time zone this browser doesn't know, so it is left out of the list.
 */
export function toPlace(raw: unknown): Place | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const r = raw as Record<string, unknown>;
	const name = text(r.name);
	if (!name || !isNumberIn(r.latitude, -90, 90) || !isNumberIn(r.longitude, -180, 180)) return null;
	if (typeof r.timezone !== 'string' || !isValidTimeZone(r.timezone)) return null;
	const detail = [text(r.admin1), text(r.country)].filter(Boolean).join(', ');
	return {
		name,
		detail: detail || undefined,
		latitude: r.latitude,
		longitude: r.longitude,
		timezone: r.timezone,
		elevation: isNumberIn(r.elevation, -500, 9000) ? r.elevation : undefined
	};
}

/** Open-Meteo leaves `results` out when nothing matches. */
export function parsePlaces(raw: unknown): Place[] {
	if (typeof raw !== 'object' || raw === null) throw new Error('Geocoding answer is not an object');
	const { results } = raw as { results?: unknown };
	if (results === undefined) return [];
	if (!Array.isArray(results)) throw new Error('Geocoding results are not a list');
	return results.map(toPlace).filter((p): p is Place => p !== null);
}

export async function searchPlaces(
	query: string,
	language: string,
	signal?: AbortSignal
): Promise<Place[]> {
	if (query.trim().length < 2) return [];
	const response = await fetch(searchUrl(query, language), { signal });
	if (!response.ok) throw new Error(`Open-Meteo geocoding responded ${response.status}`);
	return parsePlaces(await response.json());
}

/** 0.01° is about 1.1 km north–south: enough to name the village, not to find the street. */
export const REVERSE_ROUNDING = 0.01;
const roundForReverse = (v: number) =>
	(Math.round(v / REVERSE_ROUNDING) * REVERSE_ROUNDING).toFixed(2);

/**
 * Nominatim's reverse lookup at the zoom of villages and towns (13): sends only the rounded
 * position and the page's language. Its usage policy asks apps to identify themselves; the
 * browser sends the site's origin as the Referer (Referrer-Policy: strict-origin-when-cross-origin).
 */
export function reverseUrl(latitude: number, longitude: number, language: string): URL {
	const url = new URL(REVERSE_URL);
	url.searchParams.set('lat', roundForReverse(latitude));
	url.searchParams.set('lon', roundForReverse(longitude));
	url.searchParams.set('zoom', '13');
	url.searchParams.set('format', 'jsonv2');
	url.searchParams.set('accept-language', language);
	return url;
}

/** The settlement, from the smallest kind a person would name their place by. */
const SETTLEMENT_KEYS = ['village', 'town', 'city', 'hamlet', 'municipality'] as const;
const REGION_KEYS = ['state', 'province', 'region', 'county'] as const;

/**
 * A place's name and "region, country" from a Nominatim answer, checked instead of trusted;
 * null when it names nothing (at sea, or an error answer).
 */
export function parseReverse(raw: unknown): { name: string; detail?: string } | null {
	if (typeof raw !== 'object' || raw === null) return null;
	const r = raw as Record<string, unknown>;
	const address =
		typeof r.address === 'object' && r.address !== null
			? (r.address as Record<string, unknown>)
			: {};
	const name = SETTLEMENT_KEYS.map((k) => text(address[k])).find(Boolean) ?? text(r.name);
	if (!name) return null;
	const region = REGION_KEYS.map((k) => text(address[k])).find(Boolean);
	const detail = [region, text(address.country)].filter(Boolean).join(', ');
	return { name, detail: detail || undefined };
}

export async function reverseGeocode(
	latitude: number,
	longitude: number,
	language: string,
	signal?: AbortSignal
): Promise<{ name: string; detail?: string } | null> {
	const response = await fetch(reverseUrl(latitude, longitude, language), { signal });
	if (!response.ok) throw new Error(`Nominatim responded ${response.status}`);
	return parseReverse(await response.json());
}
