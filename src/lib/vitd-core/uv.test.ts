import { describe, expect, it } from 'vitest';
import { altitudeFactor, clearSkyUvIndex, SURFACE_ALBEDO } from './uv';

describe('clearSkyUvIndex', () => {
	it('is 12.5 with the sun overhead and 300 DU of ozone', () => {
		expect(clearSkyUvIndex(0, 300)).toBeCloseTo(12.5, 5);
	});

	it('is about 10 for a high summer sun at mid-latitudes (SZA 23°)', () => {
		const uvi = clearSkyUvIndex(23);
		expect(uvi).toBeGreaterThan(9.5);
		expect(uvi).toBeLessThan(10.8);
	});

	it('is low in winter at 50° N (SZA 73°)', () => {
		expect(clearSkyUvIndex(73)).toBeLessThan(1.2);
	});

	it('is zero when the sun is at or below the horizon', () => {
		expect(clearSkyUvIndex(90)).toBe(0);
		expect(clearSkyUvIndex(120)).toBe(0);
	});

	it('rises when ozone is thinner', () => {
		expect(clearSkyUvIndex(30, 250)).toBeGreaterThan(clearSkyUvIndex(30, 350));
	});
});

describe('altitudeFactor', () => {
	it('is 1 at sea level and +8% per km', () => {
		expect(altitudeFactor(0)).toBe(1);
		expect(altitudeFactor(2000)).toBeCloseTo(1.16, 5);
	});

	it('treats negative altitudes as sea level', () => {
		expect(altitudeFactor(-400)).toBe(1);
	});
});

describe('SURFACE_ALBEDO', () => {
	it('ranks fresh snow far above every other surface', () => {
		const others = Object.entries(SURFACE_ALBEDO).filter(([s]) => s !== 'snow');
		for (const [, albedo] of others) expect(albedo).toBeLessThan(SURFACE_ALBEDO.snow / 4);
	});
});
