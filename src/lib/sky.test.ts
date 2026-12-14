import { describe, expect, it } from 'vitest';
import { ADEQUATE_INTAKE_IU, toMicrograms } from './intake';
import { isSkyChoice, MANUAL_SKIES, skyFromWeatherCode } from './sky';

describe('skyFromWeatherCode', () => {
	it('splits dry weather into five cloud steps using the cloud cover', () => {
		expect(skyFromWeatherCode(0, 3)).toBe('clear');
		expect(skyFromWeatherCode(1, 25)).toBe('mostlyClear');
		expect(skyFromWeatherCode(2, 50)).toBe('partlyCloudy');
		expect(skyFromWeatherCode(2, 80)).toBe('mostlyCloudy');
		expect(skyFromWeatherCode(3, 100)).toBe('overcast');
	});

	it('falls back to the code alone without cloud cover', () => {
		expect(skyFromWeatherCode(1)).toBe('mostlyClear');
		expect(skyFromWeatherCode(3, null)).toBe('overcast');
	});

	it('recognises precipitation, fog and storms', () => {
		expect(skyFromWeatherCode(45)).toBe('fog');
		expect(skyFromWeatherCode(53)).toBe('drizzle');
		expect(skyFromWeatherCode(63)).toBe('rain');
		expect(skyFromWeatherCode(65)).toBe('heavyRain');
		expect(skyFromWeatherCode(67)).toBe('freezingRain');
		expect(skyFromWeatherCode(80)).toBe('showers');
		expect(skyFromWeatherCode(75)).toBe('heavySnow');
		expect(skyFromWeatherCode(86)).toBe('snowShowers');
		expect(skyFromWeatherCode(95)).toBe('thunderstorm');
		expect(skyFromWeatherCode(99)).toBe('hail');
	});
});

describe('manual skies', () => {
	it('let less UV through as cloud thickens', () => {
		const order = ['clear', 'mostlyClear', 'partlyCloudy', 'mostlyCloudy', 'overcast'] as const;
		for (let i = 1; i < order.length; i++)
			expect(MANUAL_SKIES[order[i]!]).toBeLessThan(MANUAL_SKIES[order[i - 1]!]);
	});

	it('offer every sky the forecast can show', () => {
		for (let code = 0; code <= 99; code++)
			expect(skyFromWeatherCode(code) in MANUAL_SKIES).toBe(true);
	});

	it('let less UV through as rain or snow gets heavier, more in showers', () => {
		expect(MANUAL_SKIES.heavyRain).toBeLessThan(MANUAL_SKIES.rain);
		expect(MANUAL_SKIES.rain).toBeLessThan(MANUAL_SKIES.drizzle);
		expect(MANUAL_SKIES.rain).toBeLessThan(MANUAL_SKIES.showers);
		expect(MANUAL_SKIES.heavySnow).toBeLessThan(MANUAL_SKIES.snow);
		expect(MANUAL_SKIES.snow).toBeLessThan(MANUAL_SKIES.snowShowers);
	});

	it('are valid choices, as is the forecast', () => {
		expect(isSkyChoice('forecast')).toBe(true);
		expect(isSkyChoice('overcast')).toBe(true);
		expect(isSkyChoice('tornado')).toBe(false);
	});
});

describe('intake', () => {
	it('measures against the EFSA adequate intake of 15 µg (600 IU)', () => {
		expect(ADEQUATE_INTAKE_IU).toBe(600);
		expect(toMicrograms(600)).toBe(15);
	});
});
