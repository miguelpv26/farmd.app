import { describe, expect, it } from 'vitest';
import { exposedFraction, PATCH_IDS, PATCHES, patchFactors, patchFactorTable } from './body';
import { diffuseFraction, SURFACE_ALBEDO } from './uv';

const grass = SURFACE_ALBEDO.grass;

describe('PATCHES', () => {
	it('add up to the whole body', () => {
		const total = PATCH_IDS.reduce((sum, id) => sum + PATCHES[id].area, 0);
		expect(total).toBeCloseTo(100, 5);
	});
});

describe('exposedFraction', () => {
	it('weights each patch by its area and uncovered share', () => {
		expect(exposedFraction({ face: 1, handsFront: 1, handsBack: 1 })).toBeCloseTo(0.055, 5);
		expect(exposedFraction({ chest: 0.5 })).toBeCloseTo(0.045, 5);
		expect(exposedFraction({})).toBe(0);
	});
});

describe('patchFactors', () => {
	it('gives a sun-facing horizontal surface the full horizontal UV index', () => {
		// Lying face up, the front of the trunk tops out at a normal pointing straight up.
		const { peak } = patchFactors('chest', 'lyingBack', 'sun', 0, 0);
		expect(peak).toBeGreaterThan(0.95);
		expect(peak).toBeLessThan(1.05);
	});

	it('gives skin pressed against the ground or a seat nothing at its contact point', () => {
		expect(patchFactors('soles', 'standing', 'sun', 30, grass).peak).toBe(0);
		expect(patchFactors('thighsBack', 'sitting', 'sun', 30, grass).mean).toBeLessThan(0.1);
		expect(patchFactors('buttocks', 'sitting', 'sun', 30, grass).mean).toBeLessThan(0.1);
		expect(patchFactors('buttocks', 'lyingBack', 'sun', 30, grass).mean).toBeLessThan(0.1);
	});

	it('lights the bum like the lower back when upright', () => {
		const bum = patchFactors('buttocks', 'standing', 'away', 40, grass);
		const back = patchFactors('lowerBack', 'standing', 'away', 40, grass);
		expect(bum.mean).toBeCloseTo(back.mean, 10);
	});

	it('averages roughly a third to a half of the horizontal UV on upright skin while moving', () => {
		// Manikin measurements put the average upright body exposure at roughly 0.3–0.6.
		for (const zenith of [20, 40]) {
			const { mean } = patchFactors('chest', 'moving', 'sun', zenith, grass);
			expect(mean).toBeGreaterThan(0.25);
			expect(mean).toBeLessThan(0.6);
		}
	});

	it('lights the side facing the sun more than the side facing away', () => {
		const towards = patchFactors('chest', 'standing', 'sun', 40, grass);
		const away = patchFactors('chest', 'standing', 'away', 40, grass);
		expect(towards.peak).toBeGreaterThan(away.peak * 1.5);
	});

	it('still gives the shaded side the sky light: about half the diffuse share', () => {
		const zenith = 30;
		const { mean } = patchFactors('upperBack', 'standing', 'sun', zenith, 0);
		expect(mean).toBeCloseTo(diffuseFraction(zenith) / 2, 2);
	});

	it('lights front and back equally when side-on', () => {
		const front = patchFactors('chest', 'standing', 'side', 40, grass);
		const back = patchFactors('upperBack', 'standing', 'side', 40, grass);
		expect(front.mean).toBeCloseTo(back.mean, 5);
	});

	it('swaps front and back between lying face up and face down', () => {
		const up = patchFactors('chest', 'lyingBack', 'sun', 30, grass);
		const down = patchFactors('upperBack', 'lyingFront', 'sun', 30, grass);
		expect(up.mean).toBeCloseTo(down.mean, 5);
		expect(patchFactors('chest', 'lyingFront', 'sun', 30, grass).mean).toBeLessThan(up.mean / 3);
	});

	it('sends far more UV to the top of the head than to the face with a high sun', () => {
		const crown = patchFactors('scalp', 'moving', 'sun', 15, grass);
		const face = patchFactors('face', 'moving', 'sun', 15, grass);
		expect(crown.peak).toBeGreaterThan(face.peak * 2);
	});

	it('adds reflected UV from snow', () => {
		const snow = patchFactors('face', 'moving', 'sun', 40, SURFACE_ALBEDO.snow);
		const onGrass = patchFactors('face', 'moving', 'sun', 40, grass);
		expect(snow.mean).toBeGreaterThan(onGrass.mean * 1.5);
	});

	it('never lets the average exceed the peak', () => {
		for (const id of PATCH_IDS) {
			const { mean, peak } = patchFactors(id, 'sitting', 'side', 35, grass);
			expect(mean).toBeLessThanOrEqual(peak + 1e-12);
		}
	});
});

describe('patchFactorTable', () => {
	it('matches patchFactors at whole degrees and interpolates between them', () => {
		const table = patchFactorTable('chest', 'standing', 'side', grass);
		const at45 = patchFactors('chest', 'standing', 'side', 45, grass);
		const at46 = patchFactors('chest', 'standing', 'side', 46, grass);
		expect(table(45).mean).toBeCloseTo(at45.mean, 10);
		expect(table(45.5).mean).toBeCloseTo((at45.mean + at46.mean) / 2, 10);
		expect(table(45.5).peak).toBeCloseTo((at45.peak + at46.peak) / 2, 10);
	});

	it('is zero once the sun is at or below the horizon', () => {
		const table = patchFactorTable('scalp', 'standing', 'sun', grass);
		expect(table(90)).toEqual({ mean: 0, peak: 0 });
		expect(table(120)).toEqual({ mean: 0, peak: 0 });
	});
});
