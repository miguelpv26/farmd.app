import { describe, expect, it } from 'vitest';
import { equationOfTime, solarDeclination, solarElevation, solarZenith } from './solar';

describe('solarDeclination', () => {
	it('is about +23.44° at the June solstice', () => {
		expect(solarDeclination(new Date('2024-06-20T20:51Z'))).toBeCloseTo(23.44, 1);
	});

	it('is about −23.44° at the December solstice', () => {
		expect(solarDeclination(new Date('2024-12-21T09:20Z'))).toBeCloseTo(-23.44, 1);
	});

	it('is about 0° at the March equinox', () => {
		expect(Math.abs(solarDeclination(new Date('2024-03-20T03:06Z')))).toBeLessThan(0.05);
	});
});

describe('equationOfTime', () => {
	it('peaks near +16.4 min in early November', () => {
		expect(equationOfTime(new Date('2024-11-03T12:00Z'))).toBeCloseTo(16.4, 0);
	});

	it('bottoms near −14.2 min in mid February', () => {
		expect(equationOfTime(new Date('2024-02-11T12:00Z'))).toBeCloseTo(-14.2, 0);
	});
});

describe('solarZenith', () => {
	it('equals latitude minus declination at solar noon (Greenwich, June solstice)', () => {
		// Solar noon at Greenwich on 21 June 2024 is about 12:02 UTC.
		const zenith = solarZenith(new Date('2024-06-21T12:02Z'), 51.4769, 0);
		expect(zenith).toBeCloseTo(51.4769 - 23.43, 1);
	});

	it('puts the sun almost overhead at the equator on the equinox at solar noon', () => {
		// Equation of time is about −7.4 min on 20 March, so solar noon at 0° E is ~12:07 UTC.
		expect(solarZenith(new Date('2024-03-20T12:07Z'), 0, 0)).toBeLessThan(0.5);
	});

	it('shifts solar noon by 4 minutes per degree of longitude', () => {
		const date = new Date('2024-06-21T12:02Z');
		const later = new Date(date.getTime() + 4 * 60_000 * 15);
		expect(solarZenith(later, 51.4769, -15)).toBeCloseTo(solarZenith(date, 51.4769, 0), 1);
	});

	it('is below the horizon at local midnight', () => {
		expect(solarElevation(new Date('2024-06-21T23:00Z'), 40.42, -3.7)).toBeLessThan(0);
	});
});
