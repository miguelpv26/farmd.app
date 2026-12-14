import { describe, expect, it } from 'vitest';
import { ageFactor, MED_BY_PHOTOTYPE, sunscreenTransmission } from './skin';

describe('MED_BY_PHOTOTYPE', () => {
	it('rises with each darker phototype', () => {
		const values = Object.values(MED_BY_PHOTOTYPE);
		for (let i = 1; i < values.length; i++) expect(values[i]).toBeGreaterThan(values[i - 1]!);
	});
});

describe('ageFactor', () => {
	it('is 1 up to 20, 0.5 at 70 and never below 0.4', () => {
		expect(ageFactor(10)).toBe(1);
		expect(ageFactor(20)).toBe(1);
		expect(ageFactor(70)).toBeCloseTo(0.5, 5);
		expect(ageFactor(100)).toBe(0.4);
	});
});

describe('sunscreenTransmission', () => {
	it('lets everything through without sunscreen', () => {
		expect(sunscreenTransmission(undefined)).toBe(1);
		expect(sunscreenTransmission(1)).toBe(1);
	});

	it('matches the label SPF only at the 2 mg/cm² test thickness', () => {
		expect(sunscreenTransmission(30, 2)).toBeCloseTo(1 / 30, 5);
	});

	it('gives SPF 50 an effective SPF of about 4 as usually applied', () => {
		const effectiveSpf = 1 / sunscreenTransmission(50);
		expect(effectiveSpf).toBeGreaterThan(3.5);
		expect(effectiveSpf).toBeLessThan(5);
	});
});
