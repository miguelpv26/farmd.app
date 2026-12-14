import type { Surface } from './types';

/** 1 UV index unit = 0.025 W/m² of erythemally weighted irradiance (WHO/WMO definition). */
export const WATTS_PER_UVI = 0.025;

/**
 * Clear-sky UV index on a horizontal surface at sea level (Madronich 2007 approximation):
 * UVI ≈ 12.5 · cos(SZA)^2.42 · (O₃ / 300 DU)^−1.23
 */
export function clearSkyUvIndex(solarZenithDeg: number, ozoneDU = 300): number {
	if (solarZenithDeg >= 90) return 0;
	const cosZenith = Math.cos((solarZenithDeg * Math.PI) / 180);
	return 12.5 * cosZenith ** 2.42 * (ozoneDU / 300) ** -1.23;
}

/** UV rises roughly 8% per 1000 m of altitude (WHO Global Solar UV Index guide gives ~10%; 8% is the conservative end). */
export function altitudeFactor(altitudeMeters: number): number {
	return 1 + 0.08 * (Math.max(0, altitudeMeters) / 1000);
}

/**
 * Share of erythemal UV that comes from the open sky instead of straight from the sun, on a
 * clear day, by solar zenith angle. Short UV wavelengths scatter strongly, so about half of the
 * UV is diffuse even with a high sun, and nearly all of it near the horizon.
 * APPROXIMATE typical clear-sky values (radiative-transfer results of the kind reported by
 * Blumthaler, McKenzie and others); to be checked against a reference model.
 */
const DIFFUSE_BY_ZENITH: ReadonlyArray<readonly [zenith: number, fraction: number]> = [
	[0, 0.42],
	[30, 0.47],
	[45, 0.53],
	[60, 0.65],
	[70, 0.76],
	[80, 0.9],
	[90, 1]
];

export function diffuseFraction(zenithDeg: number): number {
	if (zenithDeg <= 0) return DIFFUSE_BY_ZENITH[0]![1];
	for (let i = 1; i < DIFFUSE_BY_ZENITH.length; i++) {
		const [z1, f1] = DIFFUSE_BY_ZENITH[i]!;
		if (zenithDeg <= z1) {
			const [z0, f0] = DIFFUSE_BY_ZENITH[i - 1]!;
			return f0 + ((f1 - f0) * (zenithDeg - z0)) / (z1 - z0);
		}
	}
	return 1;
}

/** Fraction of incoming UV the ground reflects (WHO Global Solar UV Index guide). */
export const SURFACE_ALBEDO: Record<Surface, number> = {
	grass: 0.03,
	soil: 0.04,
	concrete: 0.08,
	water: 0.1,
	sand: 0.15,
	snow: 0.8
};
