/**
 * vitd-core: the vitamin D3 synthesis model.
 * Pure TypeScript: no DOM, no network, no Svelte. Everything here is unit-tested.
 */
export type {
	ExposureInput,
	ExposureResult,
	Facing,
	PatchId,
	Phototype,
	Posture,
	SkinExposure,
	Surface
} from './types';
export { solarZenith, solarElevation, solarDeclination, equationOfTime } from './solar';
export {
	clearSkyUvIndex,
	altitudeFactor,
	diffuseFraction,
	SURFACE_ALBEDO,
	WATTS_PER_UVI
} from './uv';
export { integrateDose, minutesToReachDose } from './dose';
export { PATCHES, PATCH_IDS, exposedFraction, patchFactors } from './body';
export { MED_BY_PHOTOTYPE, ageFactor, sunscreenTransmission } from './skin';
export { estimateExposure, iuFromDose, vitaminDRatio, HOLICK_IU } from './synthesis';
