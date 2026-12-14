import { describe, expect, it } from 'vitest';
import { integrateDose, minutesToReachDose } from './dose';

const start = new Date('2024-06-21T10:00Z');

describe('integrateDose', () => {
	it('multiplies a constant irradiance by the time in seconds', () => {
		expect(integrateDose(start, 10, () => 0.1)).toBeCloseTo(60, 5);
	});

	it('handles a duration that is not a whole number of steps', () => {
		expect(integrateDose(start, 2.5, () => 1, 1)).toBeCloseTo(150, 5);
	});

	it('is zero for a zero-length session', () => {
		expect(integrateDose(start, 0, () => 1)).toBe(0);
	});

	it('integrates a linear ramp exactly with the midpoint rule', () => {
		const ramp = (t: Date) => (t.getTime() - start.getTime()) / 60_000; // 1 W/m² per minute
		// ∫₀¹⁰ m dm (in minutes) × 60 s = 50 × 60
		expect(integrateDose(start, 10, ramp)).toBeCloseTo(3000, 5);
	});
});

describe('minutesToReachDose', () => {
	it('finds the minute a constant irradiance reaches the threshold', () => {
		// 0.1 W/m² → 6 J/m² per minute → 300 J/m² in 50 minutes
		expect(minutesToReachDose(start, 300, () => 0.1)).toBe(50);
	});

	it('returns null when the threshold is never reached', () => {
		expect(minutesToReachDose(start, 300, () => 0, 120)).toBeNull();
	});

	it('stops at maxMinutes when the steps do not divide it', () => {
		// Steps of 30 over 100 minutes: the last step is 10 minutes, not 30.
		// 1 W/m² → 60 J/m² per minute → 6000 J/m² by minute 100, never more.
		expect(minutesToReachDose(start, 6000, () => 1, 100, 30)).toBe(100);
		expect(minutesToReachDose(start, 6001, () => 1, 100, 30)).toBeNull();
	});
});
