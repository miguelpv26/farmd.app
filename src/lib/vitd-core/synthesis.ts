import { clamp01, exposedFraction, PATCH_IDS, PATCHES, patchFactorTable } from './body';
import { integrateDose, minutesToReachDose } from './dose';
import { ageFactor, MED_BY_PHOTOTYPE, sunscreenTransmission } from './skin';
import { solarZenith } from './solar';
import type { ExposureInput, ExposureResult, PatchId } from './types';
import { altitudeFactor, clearSkyUvIndex, SURFACE_ALBEDO, WATTS_PER_UVI } from './uv';

/**
 * Holick's rule of thumb: ¼ MED on ¼ of the body makes about 1000 IU of vitamin D3
 * (Holick 2004, from whole-body exposures of 1 MED ≈ 10,000–20,000 IU, at a high summer sun).
 */
export const HOLICK_IU = 1000;
const HOLICK_MED_FRACTION = 0.25;
const HOLICK_BODY_FRACTION = 0.25;

/**
 * Vitamin D-effective UV relative to erythemal (sunburn) UV, by solar zenith angle,
 * normalised to 1 for a high sun. Vitamin D synthesis depends on shorter UVB wavelengths
 * than sunburn does, and the atmosphere filters those first when the sun is low.
 * APPROXIMATE shape following McKenzie et al. 2009 and Webb & Engelsen 2006;
 * to be replaced by values computed from the action spectra once validated.
 */
const VITD_RATIO_BY_ZENITH: ReadonlyArray<readonly [zenith: number, ratio: number]> = [
	[0, 1],
	[30, 0.97],
	[45, 0.85],
	[60, 0.6],
	[70, 0.38],
	[80, 0.15],
	[90, 0]
];

export function vitaminDRatio(zenithDeg: number): number {
	if (zenithDeg <= 0) return 1;
	for (let i = 1; i < VITD_RATIO_BY_ZENITH.length; i++) {
		const [z1, r1] = VITD_RATIO_BY_ZENITH[i]!;
		if (zenithDeg <= z1) {
			const [z0, r0] = VITD_RATIO_BY_ZENITH[i - 1]!;
			return r0 + ((r1 - r0) * (zenithDeg - z0)) / (z1 - z0);
		}
	}
	return 0;
}

/**
 * Previtamin D3 does not grow without limit: after roughly one MED it reaches a
 * photo-equilibrium and extra UV turns it into inactive photoproducts (Holick et al. 1981).
 * Modelled as S·(1 − e^(−x/S)) with x in MEDs: linear for short exposures, levelling off at S.
 */
const SATURATION_MED = 0.6;

function saturate(medFraction: number): number {
	return SATURATION_MED * (1 - Math.exp(-medFraction / SATURATION_MED));
}

/**
 * IU of vitamin D3 from a vitamin D-effective dose (in MEDs) on a fraction of the body,
 * calibrated so that Holick's reference exposure gives exactly HOLICK_IU.
 */
export function iuFromDose(vitaminDMedFraction: number, bodyFraction: number, age = 30): number {
	return (
		HOLICK_IU *
		(saturate(vitaminDMedFraction) / saturate(HOLICK_MED_FRACTION)) *
		(bodyFraction / HOLICK_BODY_FRACTION) *
		ageFactor(age)
	);
}

/** The estimate is shown as a range: model error (±30% against references) plus person-to-person variation. */
const RANGE_LOW = 0.6;
const RANGE_HIGH = 1.4;
/**
 * Below this central estimate the session counts as making no vitamin D at all (night, sun at
 * the horizon, no skin uncovered). Deliberately tiny: "weak sun" is a property of the sun, reported
 * through shadowLongerThanHeight, and must not flip with session length.
 */
const NEGLIGIBLE_IU = 10;
/** Sun elevation below which your shadow is longer than you are. */
const SHADOW_RULE_ELEVATION = 45;

/**
 * A patch counts for "burns first" only if at least this share of it is bare. Slivers left by
 * clothing (UV through hair, a gap above the shoe) add their bit of vitamin D but are not
 * where a sunburn would show.
 */
const MIN_BURN_SHARE = 0.1;

const roundTo10 = (n: number) => Math.round(n / 10) * 10;

export function estimateExposure(input: ExposureInput): ExposureResult {
	const {
		latitude,
		longitude,
		start,
		durationMinutes,
		phototype,
		age = 30,
		skin,
		posture = 'moving',
		facing = 'sun',
		surface = 'grass',
		altitudeMeters = 0,
		ozoneDU = 300,
		spf,
		cloudFactor = 1
	} = input;

	const med = MED_BY_PHOTOTYPE[phototype];
	const albedo = SURFACE_ALBEDO[surface];
	/** Factors that scale every patch alike, at every instant. */
	const common = altitudeFactor(altitudeMeters) * sunscreenTransmission(spf);
	const cloudsAt = typeof cloudFactor === 'function' ? cloudFactor : () => cloudFactor;

	// Sun position and horizontal UV, clouds included, once per instant of the longest period
	// needed (the burn search, which goes past the session's end, under the clouds of then).
	const zenithAt = (t: Date) => solarZenith(t, latitude, longitude);
	const minuteCache = new Map<number, { zenith: number; uvi: number }>();
	const sky = (t: Date) => {
		const key = t.getTime();
		let v = minuteCache.get(key);
		if (!v) {
			const zenith = zenithAt(t);
			v = { zenith, uvi: clearSkyUvIndex(zenith, ozoneDU) * clamp01(cloudsAt(t)) };
			minuteCache.set(key, v);
		}
		return v;
	};

	let iu = 0;
	let minutesToBurn: number | null = null;
	let firstToBurn: PatchId | null = null;
	let medFraction = 0;
	const patchMed = {} as Record<PatchId, number>;

	for (const id of PATCH_IDS) {
		const uncovered = clamp01(skin[id] ?? 0);
		const factors = patchFactorTable(id, posture, facing, albedo);
		const irradiance = (t: Date, which: 'mean' | 'peak') => {
			const { zenith, uvi } = sky(t);
			return uvi * WATTS_PER_UVI * common * factors(zenith)[which];
		};
		const peakDose = integrateDose(start, durationMinutes, (t) => irradiance(t, 'peak'));
		patchMed[id] = peakDose / med;
		if (uncovered === 0) continue;

		const vitaminDDose = integrateDose(
			start,
			durationMinutes,
			(t) => irradiance(t, 'mean') * vitaminDRatio(sky(t).zenith)
		);
		iu += iuFromDose(vitaminDDose / med, (PATCHES[id].area / 100) * uncovered, age);

		if (uncovered < MIN_BURN_SHARE) continue;
		medFraction = Math.max(medFraction, patchMed[id]);
		const burn = minutesToReachDose(
			start,
			med,
			(t) => irradiance(t, 'peak'),
			Math.max(480, durationMinutes)
		);
		if (burn !== null && (minutesToBurn === null || burn < minutesToBurn)) {
			minutesToBurn = burn;
			firstToBurn = id;
		}
	}

	let maxSunElevation = -90;
	let peakUvIndex = 0;
	for (let m = 0; m <= durationMinutes; m++) {
		const { zenith, uvi } = sky(new Date(start.getTime() + m * 60_000));
		maxSunElevation = Math.max(maxSunElevation, 90 - zenith);
		peakUvIndex = Math.max(peakUvIndex, uvi);
	}

	return {
		iuLow: roundTo10(iu * RANGE_LOW),
		iuHigh: roundTo10(iu * RANGE_HIGH),
		minutesToBurn,
		firstToBurn,
		noMeaningfulSynthesis: iu < NEGLIGIBLE_IU,
		shadowLongerThanHeight: maxSunElevation < SHADOW_RULE_ELEVATION,
		maxSunElevation,
		peakUvIndex,
		patchMed,
		medFraction,
		exposedFraction: exposedFraction(skin)
	};
}
