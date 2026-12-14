/**
 * Sky conditions: what the user can pick by hand, and how a forecast hour is described.
 */

export type SkyKind =
	| 'clear'
	| 'mostlyClear'
	| 'partlyCloudy'
	| 'mostlyCloudy'
	| 'overcast'
	| 'fog'
	| 'drizzle'
	| 'rain'
	| 'heavyRain'
	| 'freezingRain'
	| 'showers'
	| 'snow'
	| 'heavySnow'
	| 'snowShowers'
	| 'thunderstorm'
	| 'hail';

export interface SkyState {
	kind: SkyKind;
	/** The sun is down: icons show the moon. */
	night: boolean;
}

/**
 * Skies the user can choose without a forecast, with the share of clear-sky UV they let through
 * (cloud modification factor). APPROXIMATE typical values from the review by Calbó, Pagès and
 * González (2005): thin or scattered cloud barely changes UV, a full thick overcast cuts it to
 * a third or less. Real clouds vary a lot; the forecast, when available, is better.
 * Every kind the forecast can show can also be picked, in this order. Showers let more through
 * than steady rain or snow, for the sunny spells between them; storm and hail clouds
 * (cumulonimbus) are the thickest.
 */
export const MANUAL_SKIES = {
	clear: 1,
	mostlyClear: 0.95,
	partlyCloudy: 0.85,
	mostlyCloudy: 0.65,
	overcast: 0.4,
	fog: 0.5,
	drizzle: 0.35,
	showers: 0.5,
	rain: 0.25,
	heavyRain: 0.15,
	freezingRain: 0.2,
	thunderstorm: 0.15,
	hail: 0.15,
	snowShowers: 0.5,
	snow: 0.3,
	heavySnow: 0.2
} as const satisfies Record<SkyKind, number>;

export type ManualSky = keyof typeof MANUAL_SKIES;
export const MANUAL_SKY_KINDS = Object.keys(MANUAL_SKIES) as ManualSky[];

/** What the calculator uses for the sky: a forecast, or a condition picked by hand. */
export type SkyChoice = 'forecast' | ManualSky;

export const isSkyChoice = (v: unknown): v is SkyChoice =>
	v === 'forecast' || (typeof v === 'string' && v in MANUAL_SKIES);

/** Cloud amount (0–100 %) to one of the five cloud steps, for dry weather codes. */
function byCloudCover(cover: number): SkyKind {
	if (cover < 10) return 'clear';
	if (cover < 35) return 'mostlyClear';
	if (cover < 65) return 'partlyCloudy';
	if (cover < 90) return 'mostlyCloudy';
	return 'overcast';
}

/**
 * WMO weather interpretation code (as Open-Meteo returns it) to a sky kind. For dry codes 0–3
 * the cloud cover, when known, gives a finer step than the code alone.
 */
export function skyFromWeatherCode(code: number, cloudCover?: number | null): SkyKind {
	if (code <= 3) {
		if (cloudCover != null) return byCloudCover(cloudCover);
		return (['clear', 'mostlyClear', 'partlyCloudy', 'overcast'] as const)[code] ?? 'overcast';
	}
	if (code === 45 || code === 48) return 'fog';
	if (code >= 51 && code <= 55) return 'drizzle';
	if (code === 56 || code === 57 || code === 66 || code === 67) return 'freezingRain';
	if (code === 61 || code === 63) return 'rain';
	if (code === 65) return 'heavyRain';
	if (code === 71 || code === 73 || code === 77) return 'snow';
	if (code === 75) return 'heavySnow';
	if (code === 80 || code === 81) return 'showers';
	if (code === 82) return 'heavyRain';
	if (code === 85 || code === 86) return 'snowShowers';
	if (code === 95) return 'thunderstorm';
	if (code === 96 || code === 99) return 'hail';
	return 'overcast';
}
