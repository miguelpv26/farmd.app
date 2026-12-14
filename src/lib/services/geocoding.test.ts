import { describe, expect, it } from 'vitest';
import { distanceKm, parsePlaces, parseReverse, reverseUrl, searchUrl, toPlace } from './geocoding';

describe('searchUrl', () => {
	it('sends only the trimmed query, result count and language', () => {
		const url = searchUrl('  Valencia ', 'es');
		expect(url.origin).toBe('https://geocoding-api.open-meteo.com');
		expect(url.searchParams.get('name')).toBe('Valencia');
		expect(url.searchParams.get('language')).toBe('es');
		expect([...url.searchParams.keys()].sort()).toEqual(['count', 'format', 'language', 'name']);
	});
});

describe('toPlace', () => {
	it('keeps the fields the calculator needs', () => {
		expect(
			toPlace({
				name: 'Valencia',
				latitude: 39.47,
				longitude: -0.38,
				elevation: 15,
				timezone: 'Europe/Madrid',
				country: 'Spain',
				admin1: 'Valencia'
			})
		).toEqual({
			name: 'Valencia',
			detail: 'Valencia, Spain',
			latitude: 39.47,
			longitude: -0.38,
			timezone: 'Europe/Madrid',
			elevation: 15
		});
	});

	it('drops results without a time zone', () => {
		expect(toPlace({ name: 'Somewhere', latitude: 0, longitude: 0 })).toBeNull();
	});

	it('drops results it cannot trust', () => {
		const ok = { name: 'Valencia', latitude: 39.47, longitude: -0.38, timezone: 'Europe/Madrid' };
		expect(toPlace(ok)).not.toBeNull();
		expect(toPlace(null)).toBeNull();
		expect(toPlace({ ...ok, name: '  ' })).toBeNull();
		expect(toPlace({ ...ok, latitude: 91 })).toBeNull();
		expect(toPlace({ ...ok, longitude: '-0.38' })).toBeNull();
		expect(toPlace({ ...ok, timezone: 'Not/AZone' })).toBeNull();
	});

	it('leaves out unusable extras instead of the whole place', () => {
		expect(
			toPlace({
				name: 'Valencia',
				latitude: 39.47,
				longitude: -0.38,
				timezone: 'Europe/Madrid',
				elevation: 1e9,
				country: 42
			})
		).toEqual({
			name: 'Valencia',
			detail: undefined,
			latitude: 39.47,
			longitude: -0.38,
			timezone: 'Europe/Madrid',
			elevation: undefined
		});
	});
});

describe('parsePlaces', () => {
	it('reads no results as an empty list and keeps only valid places', () => {
		expect(parsePlaces({ generationtime_ms: 0.4 })).toEqual([]);
		expect(
			parsePlaces({
				results: [
					{ name: 'Valencia', latitude: 39.47, longitude: -0.38, timezone: 'Europe/Madrid' },
					{ name: 'Nowhere', latitude: 0, longitude: 0 }
				]
			}).map((p) => p.name)
		).toEqual(['Valencia']);
	});

	it('rejects answers that are not a result list', () => {
		expect(() => parsePlaces(null)).toThrow();
		expect(() => parsePlaces({ results: 'Valencia' })).toThrow();
	});
});

describe('distanceKm', () => {
	const alcoy = { latitude: 38.698, longitude: -0.4736 };
	it('is zero for the same point', () => {
		expect(distanceKm(alcoy, alcoy)).toBe(0);
	});
	it('gives the known distance between two towns, either way', () => {
		const valencia = { latitude: 39.4699, longitude: -0.3763 };
		expect(distanceKm(alcoy, valencia)).toBeCloseTo(86, 0);
		expect(distanceKm(valencia, alcoy)).toBeCloseTo(distanceKm(alcoy, valencia), 9);
	});
	it('tells a short move from GPS jitter', () => {
		// About 0.001° of latitude is 111 m.
		expect(distanceKm(alcoy, { ...alcoy, latitude: alcoy.latitude + 0.001 })).toBeCloseTo(0.111, 2);
	});
});

describe('reverseUrl', () => {
	it('sends only the position rounded to 0.01°, the zoom, format and language', () => {
		const url = reverseUrl(38.73391, -0.40462, 'es');
		expect(url.origin).toBe('https://nominatim.openstreetmap.org');
		expect(url.searchParams.get('lat')).toBe('38.73');
		expect(url.searchParams.get('lon')).toBe('-0.40');
		expect(url.searchParams.get('accept-language')).toBe('es');
		expect([...url.searchParams.keys()].sort()).toEqual([
			'accept-language',
			'format',
			'lat',
			'lon',
			'zoom'
		]);
	});
});

describe('parseReverse', () => {
	it('takes the village, then the region and country', () => {
		const raw = {
			name: 'Catamarruch',
			address: {
				village: 'Catamarruch',
				municipality: 'Planes',
				county: 'el Comtat',
				state: 'Valencian Community',
				country: 'Spain'
			}
		};
		expect(parseReverse(raw)).toEqual({
			name: 'Catamarruch',
			detail: 'Valencian Community, Spain'
		});
	});

	it('takes the city when there is no village or town, and a province without a state', () => {
		const raw = {
			address: { suburb: 'Ruzafa', city: 'Valencia', province: 'Valencia', country: 'España' }
		};
		expect(parseReverse(raw)).toEqual({ name: 'Valencia', detail: 'Valencia, España' });
	});

	it('is null for an error answer, the open sea, or junk', () => {
		expect(parseReverse({ error: 'Unable to geocode' })).toBeNull();
		expect(parseReverse({ address: {} })).toBeNull();
		expect(parseReverse('nope')).toBeNull();
		expect(parseReverse({ name: 42, address: { country: 'Spain' } })).toBeNull();
	});

	it('keeps a name without region or country', () => {
		expect(parseReverse({ address: { town: 'Alcoy' } })).toEqual({
			name: 'Alcoy',
			detail: undefined
		});
	});
});
