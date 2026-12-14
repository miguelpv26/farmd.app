import { describe, expect, it } from 'vitest';
import { isValidTimeZone, nowInZone, zonedDateTimeToInstant } from './time';

describe('zonedDateTimeToInstant', () => {
	it('handles summer and winter time in Madrid', () => {
		expect(zonedDateTimeToInstant('2026-06-21', '13:00', 'Europe/Madrid').toISOString()).toBe(
			'2026-06-21T11:00:00.000Z'
		);
		expect(zonedDateTimeToInstant('2026-12-21', '13:00', 'Europe/Madrid').toISOString()).toBe(
			'2026-12-21T12:00:00.000Z'
		);
	});

	it('handles zones west of Greenwich and without DST', () => {
		expect(zonedDateTimeToInstant('2026-07-04', '09:30', 'America/New_York').toISOString()).toBe(
			'2026-07-04T13:30:00.000Z'
		);
		expect(zonedDateTimeToInstant('2026-01-01', '00:00', 'Asia/Tokyo').toISOString()).toBe(
			'2025-12-31T15:00:00.000Z'
		);
	});

	it('moves a time in the skipped DST hour forward', () => {
		// Madrid skips 02:00–03:00 on 29 March 2026.
		expect(zonedDateTimeToInstant('2026-03-29', '02:30', 'Europe/Madrid').toISOString()).toBe(
			'2026-03-29T01:30:00.000Z'
		);
	});
});

describe('nowInZone', () => {
	it('gives the local date and time of the zone', () => {
		const now = new Date('2026-06-21T23:30:00Z');
		expect(nowInZone('Europe/Madrid', now)).toEqual({ date: '2026-06-22', time: '01:30' });
		expect(nowInZone('America/New_York', now)).toEqual({ date: '2026-06-21', time: '19:30' });
	});
});

describe('isValidTimeZone', () => {
	it('accepts IANA names and rejects junk', () => {
		expect(isValidTimeZone('Europe/Madrid')).toBe(true);
		expect(isValidTimeZone('Not/AZone')).toBe(false);
	});
});
