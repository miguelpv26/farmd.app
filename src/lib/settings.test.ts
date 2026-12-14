import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, MAX_SETUP_NAME, parseSettings } from './settings';

describe('parseSettings', () => {
	it('returns the defaults when nothing is saved or storage is corrupt', () => {
		expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
		expect(parseSettings('{not json')).toEqual(DEFAULT_SETTINGS);
	});

	it('keeps valid saved values', () => {
		const saved = {
			...DEFAULT_SETTINGS,
			phototype: 5,
			sex: 'female',
			age: 64,
			spf: 30,
			surface: 'snow',
			sky: 'mostlyCloudy',
			setup: {
				outfit: { hair: 'none', hat: 'wide', top: 'tank', bottom: 'knee', feet: 'shoes' },
				pose: { posture: 'standing', facing: 'away' },
				overrides: { chest: 1 }
			},
			savedSetups: [
				{
					id: 'x1',
					name: 'Lunch break',
					outfit: { hair: 'full', hat: 'none', top: 'tshirt', bottom: 'trousers', feet: 'shoes' },
					pose: { posture: 'sitting', facing: 'sun' },
					overrides: {}
				}
			]
		};
		expect(parseSettings(JSON.stringify(saved))).toEqual(saved);
	});

	it('replaces invalid values with defaults, field by field', () => {
		const result = parseSettings(
			JSON.stringify({
				phototype: 9,
				sex: 'other',
				sky: 'tornado',
				age: -3,
				spf: 42,
				surface: 'lava',
				setup: { outfit: { hair: 'mohawk' }, pose: { posture: 'moving', facing: 'sun' } },
				place: { latitude: 200, longitude: 0, timezone: 'Europe/Madrid' }
			})
		);
		expect(result.phototype).toBe(DEFAULT_SETTINGS.phototype);
		expect(result.sex).toBeNull();
		expect(result.sky).toBe(DEFAULT_SETTINGS.sky);
		expect(result.age).toBe(DEFAULT_SETTINGS.age);
		expect(result.spf).toBe(DEFAULT_SETTINGS.spf);
		expect(result.surface).toBe(DEFAULT_SETTINGS.surface);
		expect(result.setup).toEqual(DEFAULT_SETTINGS.setup);
		expect(result.place).toEqual(DEFAULT_SETTINGS.place);
	});

	it('reads old (v1) settings, keeping everything but the body-part checklist', () => {
		const result = parseSettings(JSON.stringify({ age: 50, exposed: ['face', 'hands'] }));
		expect(result.age).toBe(50);
		expect(result.setup).toEqual(DEFAULT_SETTINGS.setup);
	});

	it('reads the removed "thinning" hair as hair', () => {
		const setup = {
			...DEFAULT_SETTINGS.setup,
			outfit: { ...DEFAULT_SETTINGS.setup.outfit, hair: 'thin' }
		};
		expect(parseSettings(JSON.stringify({ setup })).setup.outfit.hair).toBe('full');
	});

	it('drops saved setups that are invalid or unnamed, and trims long names', () => {
		const valid = DEFAULT_SETTINGS.setup;
		const result = parseSettings(
			JSON.stringify({
				savedSetups: [
					{ id: 'a', name: '   ', ...valid },
					{ id: 'b', name: 'Fine', outfit: { hair: 'x' }, pose: valid.pose },
					{ id: 'c', name: 'x'.repeat(100), ...valid }
				]
			})
		);
		expect(result.savedSetups).toHaveLength(1);
		expect(result.savedSetups[0]!.name).toHaveLength(MAX_SETUP_NAME);
	});
});
