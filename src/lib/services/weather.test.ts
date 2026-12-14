import { describe, expect, it } from 'vitest';
import {
	elevationUrl,
	parseElevation,
	clearSkyUvAt,
	cloudFactor,
	cloudFactorAt,
	skyAt,
	forecastUrl,
	parseForecast,
	roundCoordinate
} from './weather';

describe('parseForecast', () => {
	const answer = () => ({
		timezone: 'Europe/Madrid',
		elevation: 657,
		hourly: {
			time: ['2026-06-21T12:00', '2026-06-21T13:00'],
			uv_index: [6, null],
			uv_index_clear_sky: [8, 9],
			weather_code: [1, 61],
			cloud_cover: [20, 95],
			is_day: [1, 1]
		}
	});

	it('keeps a well-formed answer, with missing UV read as 0', () => {
		expect(parseForecast(answer())).toEqual({
			timezone: 'Europe/Madrid',
			elevation: 657,
			time: ['2026-06-21T12:00', '2026-06-21T13:00'],
			uvIndex: [6, 0],
			uvIndexClearSky: [8, 9],
			weatherCode: [1, 61],
			cloudCover: [20, 95],
			isDay: [1, 1]
		});
	});

	it('rejects answers it cannot use', () => {
		expect(() => parseForecast(null)).toThrow();
		expect(() => parseForecast('<html>')).toThrow();
		expect(() => parseForecast({ ...answer(), timezone: 'Not/AZone' })).toThrow();
		expect(() => parseForecast({ ...answer(), hourly: undefined })).toThrow();
		const badHour = answer();
		badHour.hourly.time[1] = 'tomorrow';
		expect(() => parseForecast(badHour)).toThrow();
		const short = answer();
		short.hourly.uv_index_clear_sky = [8];
		expect(() => parseForecast(short)).toThrow();
	});

	it('neutralises bad values one by one', () => {
		const data = answer() as Record<string, unknown> & ReturnType<typeof answer>;
		data.elevation = Number.NaN;
		Object.assign(data.hourly, {
			uv_index: ['9', -1],
			uv_index_clear_sky: [Infinity, 500],
			weather_code: [1.5, 61],
			cloud_cover: [20, 140],
			is_day: [1, 'yes']
		});
		const parsed = parseForecast(data);
		expect(parsed.elevation).toBeUndefined();
		expect(parsed.uvIndex).toEqual([0, 0]);
		expect(parsed.uvIndexClearSky).toEqual([0, 0]);
		expect(parsed.weatherCode).toEqual([null, 61]);
		expect(parsed.cloudCover).toEqual([20, null]);
		expect(parsed.isDay).toEqual([1, null]);
	});

	it('drops optional series that do not match the hours', () => {
		const data = answer();
		data.hourly.weather_code = [1];
		expect(parseForecast(data).weatherCode).toEqual([]);
	});
});

describe('roundCoordinate', () => {
	it('rounds to the nearest 0.05°', () => {
		expect(roundCoordinate(40.4168)).toBe(40.4);
		expect(roundCoordinate(-3.7038)).toBe(-3.7);
		expect(roundCoordinate(40.4251)).toBe(40.45);
	});
});

describe('forecastUrl', () => {
	it('never sends the exact location', () => {
		const url = forecastUrl(40.416775, -3.70379);
		expect(url.searchParams.get('latitude')).toBe('40.4');
		expect(url.searchParams.get('longitude')).toBe('-3.7');
	});

	it('asks only for the UV data the model needs', () => {
		const url = forecastUrl(0, 0);
		expect(url.origin).toBe('https://api.open-meteo.com');
		expect(url.searchParams.get('hourly')).toBe(
			'uv_index,uv_index_clear_sky,weather_code,cloud_cover,is_day'
		);
		expect(url.searchParams.get('timezone')).toBe('auto');
	});
});

describe('cloudFactor', () => {
	it('is the all-sky to clear-sky ratio, clamped to 0–1', () => {
		expect(cloudFactor(4, 8)).toBe(0.5);
		expect(cloudFactor(9, 8)).toBe(1);
	});

	it('is 1 at night instead of dividing by zero', () => {
		expect(cloudFactor(0, 0)).toBe(1);
	});
});

describe('cloudFactorAt', () => {
	const forecast = {
		timezone: 'Europe/Madrid',
		elevation: 650,
		time: ['2026-06-21T12:00', '2026-06-21T13:00'],
		uvIndex: [6, 3],
		uvIndexClearSky: [8, 9],
		weatherCode: [1, 61],
		cloudCover: [20, 95],
		isDay: [1, 1]
	};

	it('uses the forecast hour the session starts in', () => {
		expect(cloudFactorAt(forecast, '2026-06-21', '13:45')).toBeCloseTo(1 / 3, 5);
	});

	it('returns null outside the forecast', () => {
		expect(cloudFactorAt(forecast, '2026-07-01', '13:00')).toBeNull();
		expect(skyAt(forecast, '2026-07-01', '13:00')).toBeNull();
	});

	it('gives the clear-sky UV of that hour', () => {
		expect(clearSkyUvAt(forecast, '2026-06-21', '13:20')).toBe(9);
		expect(clearSkyUvAt(forecast, '2026-07-01', '13:00')).toBeNull();
	});

	it('describes the sky of that hour', () => {
		expect(skyAt(forecast, '2026-06-21', '12:30')).toEqual({ kind: 'mostlyClear', night: false });
		expect(skyAt(forecast, '2026-06-21', '13:10')).toEqual({ kind: 'rain', night: false });
	});
});

describe('elevationUrl', () => {
	it('sends only the position rounded like the forecast', () => {
		const url = elevationUrl(38.7339, -0.4046);
		expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/elevation');
		expect(url.searchParams.get('latitude')).toBe('38.75');
		expect(url.searchParams.get('longitude')).toBe('-0.4');
		expect([...url.searchParams.keys()].sort()).toEqual(['latitude', 'longitude']);
	});
});

describe('parseElevation', () => {
	it('reads the first value', () => {
		expect(parseElevation({ elevation: [562] })).toBe(562);
		expect(parseElevation({ elevation: [0] })).toBe(0);
	});

	it('is null for junk or out-of-range values', () => {
		expect(parseElevation({ elevation: [] })).toBeNull();
		expect(parseElevation({ elevation: ['562'] })).toBeNull();
		expect(parseElevation({ elevation: [99999] })).toBeNull();
		expect(parseElevation({ error: true })).toBeNull();
		expect(parseElevation(null)).toBeNull();
	});
});
