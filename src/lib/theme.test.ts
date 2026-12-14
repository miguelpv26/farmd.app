import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, parseTheme, toggledChoice } from './theme';

describe('parseTheme', () => {
	it('accepts the two themes', () => {
		expect(parseTheme('light')).toBe('light');
		expect(parseTheme('dark')).toBe('dark');
	});

	it('ignores anything else', () => {
		for (const raw of [null, undefined, '', 'Dark', 'system', 1, {}]) {
			expect(parseTheme(raw)).toBeNull();
		}
	});
});

describe('toggledChoice', () => {
	it('stores the theme that differs from the system', () => {
		expect(toggledChoice('light', 'light')).toBe('dark');
		expect(toggledChoice('dark', 'dark')).toBe('light');
	});

	it("stores nothing when flipping back to the system's theme", () => {
		expect(toggledChoice('dark', 'light')).toBeNull();
		expect(toggledChoice('light', 'dark')).toBeNull();
	});
});

describe('static/theme.js', () => {
	it('reads the same storage key as theme.ts', () => {
		const script = readFileSync(new URL('../../static/theme.js', import.meta.url), 'utf8');
		expect(script).toContain(`'${THEME_STORAGE_KEY}'`);
	});
});
